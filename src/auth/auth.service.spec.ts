import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockUser = {
    id: 1,
    email: 'test@example.com',
    name: 'Test User',
    role: Role.STUDENT,
    createdAt: new Date('2026-01-01'),
  };

  const mockUsersService = {
    validateUser: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
    decode: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should return the access token, its lifetime in seconds and the user', async () => {
      mockUsersService.validateUser.mockResolvedValue(mockUser);
      mockJwtService.sign.mockReturnValue('mock.jwt.token');
      mockJwtService.decode.mockReturnValue({ iat: 1_000, exp: 1_000 + 7 * 24 * 60 * 60 });

      const result = await service.login('test@example.com', 'Password123');

      expect(result).toEqual({
        access_token: 'mock.jwt.token',
        token_type: 'Bearer',
        expires_in: 604_800,
        user: {
          id: mockUser.id,
          email: mockUser.email,
          name: mockUser.name,
          role: mockUser.role,
          createdAt: mockUser.createdAt,
        },
      });
      expect(mockUsersService.validateUser).toHaveBeenCalledWith('test@example.com', 'Password123');
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        role: mockUser.role,
      });
    });

    it('should throw UnauthorizedException when credentials are invalid', async () => {
      mockUsersService.validateUser.mockResolvedValue(null);

      const attempt = service.login('test@example.com', 'wrongpassword');

      await expect(attempt).rejects.toThrow(UnauthorizedException);
      await expect(attempt).rejects.toThrow('Invalid email or password');
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });
  });
});
