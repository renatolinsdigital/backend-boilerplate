import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException, UserNotFoundException } from '../common';
import { Prisma, Role } from '../prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prismaService: PrismaService;

  const mockUser = {
    id: 1,
    email: 'test@example.com',
    name: 'Test User',
    password: 'stored-hash',
    role: Role.STUDENT,
    createdAt: new Date('2026-01-01'),
  };

  const prismaError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('mock prisma error', {
      code,
      clientVersion: 'test',
    });

  const mockPrismaService = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
  };

  const mockPasswords = {
    hash: vi.fn(),
    verify: vi.fn(),
    needsRehash: vi.fn(),
  };

  beforeEach(async () => {
    mockPasswords.hash.mockResolvedValue('new-argon2-hash');
    mockPasswords.needsRehash.mockReturnValue(false);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: PasswordService, useValue: mockPasswords },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOneByEmail', () => {
    it('should return a user when found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findOneByEmail('test@example.com');

      expect(result).toEqual(mockUser);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
      });
    });

    it('should return null when user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      expect(await service.findOneByEmail('notfound@example.com')).toBeNull();
    });
  });

  describe('findOneById', () => {
    it('should return a user when found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findOneById(1);

      expect(result).toEqual(mockUser);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('should return null when user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      expect(await service.findOneById(999)).toBeNull();
    });
  });

  describe('create', () => {
    it('should store the Argon2id hash, never the password', async () => {
      const createData = {
        email: 'new@example.com',
        name: 'New User',
        password: 'a long and unusual passphrase',
        role: Role.STUDENT,
      };
      mockPrismaService.user.create.mockResolvedValue({ ...mockUser, ...createData });

      await service.create(createData);

      expect(mockPasswords.hash).toHaveBeenCalledWith('a long and unusual passphrase');
      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: createData.email,
          name: createData.name,
          password: 'new-argon2-hash',
          role: Role.STUDENT,
        },
      });
    });

    it('should leave the role out so the database default (GUEST) applies', async () => {
      mockPrismaService.user.create.mockResolvedValue({ ...mockUser, role: Role.GUEST });

      await service.create({
        email: 'guest@example.com',
        password: 'a long and unusual passphrase',
      });

      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: { email: 'guest@example.com', name: null, password: 'new-argon2-hash' },
      });
    });

    it('should throw a generic REGISTRATION_FAILED when the email is already registered', async () => {
      mockPrismaService.user.create.mockRejectedValue(prismaError('P2002'));

      const attempt = service.create({
        email: 'taken@example.com',
        password: 'a long and unusual passphrase',
      });

      await expect(attempt).rejects.toBeInstanceOf(ApiException);
      await expect(attempt).rejects.toMatchObject({ code: 'REGISTRATION_FAILED' });
      await expect(attempt).rejects.toThrow('Registration failed. Please try again later');
    });

    it('should rethrow unexpected errors untouched', async () => {
      const error = new Error('connection lost');
      mockPrismaService.user.create.mockRejectedValue(error);

      await expect(
        service.create({ email: 'a@example.com', password: 'a long and unusual passphrase' }),
      ).rejects.toBe(error);
    });
  });

  describe('validateUser', () => {
    it('should return the user without the password when credentials are valid', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPasswords.verify.mockResolvedValue(true);

      const result = await service.validateUser('test@example.com', 'the password');

      expect(result).not.toHaveProperty('password');
      expect(result?.email).toBe('test@example.com');
      expect(mockPasswords.verify).toHaveBeenCalledWith('the password', 'stored-hash');
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
        omit: { password: false },
      });
    });

    it('should return null when user not found, still verifying against a dummy hash', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPasswords.verify.mockResolvedValue(false);

      const result = await service.validateUser('notfound@example.com', 'the password');

      expect(result).toBeNull();
      // Same amount of hashing work as for a real user, so timing doesn't reveal unknown emails
      expect(mockPasswords.verify).toHaveBeenCalledTimes(1);
      expect(mockPasswords.verify).toHaveBeenCalledWith('the password', 'new-argon2-hash');
    });

    it('should return null when the password is incorrect', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPasswords.verify.mockResolvedValue(false);

      expect(await service.validateUser('test@example.com', 'wrong')).toBeNull();
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    describe('upgrading an outdated hash (bcrypt, or weaker Argon2id)', () => {
      beforeEach(() => {
        mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
        mockPasswords.verify.mockResolvedValue(true);
        mockPasswords.needsRehash.mockReturnValue(true);
      });

      it('re-hashes the password the user just proved they know', async () => {
        await service.validateUser('test@example.com', 'the password');

        expect(mockPasswords.hash).toHaveBeenLastCalledWith('the password');
        expect(prismaService.user.update).toHaveBeenCalledWith({
          where: { id: 1 },
          data: { password: 'new-argon2-hash' },
        });
      });

      it('does not block the login when saving the new hash fails', async () => {
        const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
        mockPrismaService.user.update.mockRejectedValue(new Error('db is read-only'));

        const result = await service.validateUser('test@example.com', 'the password');

        expect(result?.id).toBe(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('Could not upgrade'));
      });
    });

    it('leaves an up-to-date hash alone', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPasswords.verify.mockResolvedValue(true);

      await service.validateUser('test@example.com', 'the password');

      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });
  });

  describe('findByPage', () => {
    it('should return paginated users', async () => {
      const mockUsers = [
        { id: 1, email: 'user1@example.com', name: 'User 1', createdAt: new Date() },
        { id: 2, email: 'user2@example.com', name: 'User 2', createdAt: new Date() },
      ];
      mockPrismaService.user.findMany.mockResolvedValue(mockUsers);
      mockPrismaService.user.count.mockResolvedValue(25);

      const result = await service.findByPage(1, 10);

      expect(result.data).toEqual(mockUsers);
      expect(result.pagination).toEqual({ page: 1, limit: 10, total: 25, pages: 3 });
      expect(prismaService.user.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        orderBy: { id: 'asc' },
        select: { id: true, email: true, name: true, createdAt: true },
      });
    });

    it('should calculate correct skip value for different pages', async () => {
      mockPrismaService.user.findMany.mockResolvedValue([]);
      mockPrismaService.user.count.mockResolvedValue(0);

      await service.findByPage(3, 10);

      expect(prismaService.user.findMany).toHaveBeenCalledWith({
        skip: 20,
        take: 10,
        orderBy: { id: 'asc' },
        select: expect.any(Object),
      });
    });

    it('should use default values when no parameters provided', async () => {
      mockPrismaService.user.findMany.mockResolvedValue([]);
      mockPrismaService.user.count.mockResolvedValue(0);

      await service.findByPage();

      expect(prismaService.user.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        orderBy: { id: 'asc' },
        select: expect.any(Object),
      });
    });
  });

  describe('delete', () => {
    it('should delete a user by id', async () => {
      mockPrismaService.user.delete.mockResolvedValue(mockUser);

      const result = await service.delete(1);

      expect(result).toEqual(mockUser);
      expect(prismaService.user.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('should throw UserNotFoundException when the user does not exist', async () => {
      mockPrismaService.user.delete.mockRejectedValue(prismaError('P2025'));

      await expect(service.delete(999)).rejects.toThrow(UserNotFoundException);
    });
  });
});
