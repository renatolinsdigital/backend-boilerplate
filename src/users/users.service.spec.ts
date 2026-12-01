import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { Prisma, Role } from '../prisma/client';
import * as bcrypt from 'bcryptjs';
import { UserNotFoundException } from '../common';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

vi.mock('bcryptjs');

describe('UsersService', () => {
  let service: UsersService;
  let prismaService: PrismaService;

  const mockUser = {
    id: 1,
    email: 'test@example.com',
    name: 'Test User',
    password: 'hashedPassword',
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
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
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

      const result = await service.findOneByEmail('notfound@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findOneById', () => {
    it('should return a user when found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findOneById(1);

      expect(result).toEqual(mockUser);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('should return null when user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.findOneById(999);

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a new user with hashed password', async () => {
      const createData = {
        email: 'new@example.com',
        name: 'New User',
        password: 'Password123',
        role: Role.STUDENT,
      };

      const hashedPassword = 'hashed_Password123';
      (bcrypt.hash as Mock).mockResolvedValue(hashedPassword);
      mockPrismaService.user.create.mockResolvedValue({ ...mockUser, ...createData });

      await service.create(createData);

      expect(bcrypt.hash).toHaveBeenCalledWith('Password123', 10);
      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: createData.email,
          name: createData.name,
          password: hashedPassword,
          role: Role.STUDENT,
        },
      });
    });

    it('should leave the role undefined so the database default (GUEST) applies', async () => {
      (bcrypt.hash as Mock).mockResolvedValue('hashedPassword');
      mockPrismaService.user.create.mockResolvedValue({ ...mockUser, role: Role.GUEST });

      await service.create({ email: 'guest@example.com', password: 'Password123' });

      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ role: undefined }),
      });
    });

    it('should throw a generic BadRequestException when the email is already registered', async () => {
      (bcrypt.hash as Mock).mockResolvedValue('hashedPassword');
      mockPrismaService.user.create.mockRejectedValue(prismaError('P2002'));

      const attempt = service.create({ email: 'taken@example.com', password: 'Password123' });

      await expect(attempt).rejects.toThrow(BadRequestException);
      await expect(attempt).rejects.toThrow('Registration failed. Please try again later');
    });

    it('should rethrow unexpected errors untouched', async () => {
      const error = new Error('connection lost');
      (bcrypt.hash as Mock).mockResolvedValue('hashedPassword');
      mockPrismaService.user.create.mockRejectedValue(error);

      await expect(
        service.create({ email: 'a@example.com', password: 'Password123' }),
      ).rejects.toBe(error);
    });
  });

  describe('validateUser', () => {
    it('should return user without password when credentials are valid', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as Mock).mockResolvedValue(true);

      const result = await service.validateUser('test@example.com', 'Password123');

      expect(result).not.toHaveProperty('password');
      expect(result?.email).toBe('test@example.com');
      expect(bcrypt.compare).toHaveBeenCalledWith('Password123', 'hashedPassword');
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
        omit: { password: false },
      });
    });

    it('should return null when user not found, still comparing against a dummy hash', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      (bcrypt.compare as Mock).mockResolvedValue(false);

      const result = await service.validateUser('notfound@example.com', 'Password123');

      expect(result).toBeNull();
      // Same amount of bcrypt work as for a real user, so timing doesn't reveal unknown emails
      expect(bcrypt.compare).toHaveBeenCalledTimes(1);
    });

    it('should return null when password is incorrect', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as Mock).mockResolvedValue(false);

      const result = await service.validateUser('test@example.com', 'wrongpassword');

      expect(result).toBeNull();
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
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 25,
        pages: 3,
      });
      expect(prismaService.user.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        orderBy: { id: 'asc' },
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
        },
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
      expect(prismaService.user.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('should throw UserNotFoundException when the user does not exist', async () => {
      mockPrismaService.user.delete.mockRejectedValue(prismaError('P2025'));

      await expect(service.delete(999)).rejects.toThrow(UserNotFoundException);
    });
  });
});
