import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ApiException, ErrorCode, UserNotFoundException } from '../common/errors';
import { Prisma, Role } from '../prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

interface CreateUserData {
  email: string;
  password: string;
  name?: string | undefined;
  /** Trusted callers only (seeding, admin tooling). The public registration schema never sets it. */
  role?: Role | undefined;
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  /**
   * Verified against when the email is unknown so that login takes about as long as for a real
   * user, which stops response timing from revealing which emails exist.
   */
  private readonly dummyPasswordHash: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {
    this.dummyPasswordHash = this.passwords.hash('not-a-real-password');
  }

  /** Password hashes are omitted by default (see PrismaService). */
  async findOneByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findOneById(id: number) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async create(data: CreateUserData) {
    const password = await this.passwords.hash(data.password);

    try {
      return await this.prisma.user.create({
        data: {
          email: data.email,
          name: data.name ?? null,
          password,
          // Left out when unset, so the database default (GUEST) applies
          ...(data.role && { role: data.role }),
        },
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        // Generic message so the response doesn't reveal that the email is already registered
        throw new ApiException(
          HttpStatus.BAD_REQUEST,
          ErrorCode.REGISTRATION_FAILED,
          'Registration failed. Please try again later',
        );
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

    // Always run a verification, even for unknown emails (see dummyPasswordHash)
    const passwordHash = user?.password ?? (await this.dummyPasswordHash);
    const passwordMatches = await this.passwords.verify(password, passwordHash);

    if (!user || !passwordMatches) {
      return null;
    }

    await this.upgradeHashIfOutdated(user.id, user.password, password);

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

  /**
   * Replaces a bcrypt or weaker Argon2id hash with a current one. The user just proved they know
   * the password, which is the only moment it can be re-hashed. A failure here must not block the
   * login: the old hash keeps working and the next login tries again.
   */
  private async upgradeHashIfOutdated(userId: number, storedHash: string, password: string) {
    if (!this.passwords.needsRehash(storedHash)) {
      return;
    }

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { password: await this.passwords.hash(password) },
      });
    } catch (error) {
      this.logger.warn(
        `Could not upgrade the password hash of user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
