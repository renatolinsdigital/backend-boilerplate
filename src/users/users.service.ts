import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, Role } from '../prisma/client';
import * as bcrypt from 'bcryptjs';
import { UserNotFoundException } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';

const BCRYPT_ROUNDS = 10;

interface CreateUserData {
  email: string;
  password: string;
  name?: string;
  /** Trusted callers only (seeding, admin tooling). The public registration schema never sets it. */
  role?: Role;
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

@Injectable()
export class UsersService {
  /**
   * Compared against when the email is unknown so that login takes about as long
   * as for a real user, which stops response timing from revealing which emails exist.
   */
  private readonly dummyPasswordHash: Promise<string>;

  constructor(private readonly prisma: PrismaService) {
    this.dummyPasswordHash = bcrypt.hash('not-a-real-password', BCRYPT_ROUNDS);
  }

  /** Password hashes are omitted by default (see PrismaService). */
  async findOneByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findOneById(id: number) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async create(data: CreateUserData) {
    const password = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

    try {
      // `role` falls back to the database default (GUEST) when undefined
      return await this.prisma.user.create({
        data: { email: data.email, name: data.name, password, role: data.role },
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        // Generic message so the response doesn't reveal that the email is already registered
        throw new BadRequestException('Registration failed. Please try again later');
      }
      throw error;
    }
  }

  /** Returns the user (without password) when the credentials are valid, otherwise null. */
  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      omit: { password: false },
    });

    // Always run a comparison, even for unknown emails (see dummyPasswordHash)
    const passwordHash = user?.password ?? (await this.dummyPasswordHash);
    const passwordMatches = await bcrypt.compare(password, passwordHash);

    if (!user || !passwordMatches) {
      return null;
    }

    const { password: _password, ...result } = user;
    return result;
  }

  async findByPage(page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        // Stable order, otherwise rows can repeat or be skipped between pages
        orderBy: { id: 'asc' },
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
        },
      }),
      this.prisma.user.count(),
    ]);

    return {
      data: users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async delete(id: number) {
    try {
      return await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, 'P2025')) {
        throw new UserNotFoundException();
      }
      throw error;
    }
  }
}
