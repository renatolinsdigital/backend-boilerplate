import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ApiException } from '../common';
import { Role } from '../prisma/client';
import { AuthService } from './auth.service';
import { RefreshTokenService } from './refresh-token.service';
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

  const mockUsersService = { validateUser: vi.fn() };
  const mockJwtService = { sign: vi.fn(), decode: vi.fn() };
  const mockRefreshTokens = {
    issue: vi.fn(),
    consume: vi.fn(),
    revoke: vi.fn(),
    revokeAllForUser: vi.fn(),
  };

  const expectedSession = {
    access_token: 'mock.jwt.token',
    refresh_token: 'raw-refresh-token',
    token_type: 'Bearer',
    expires_in: 900,
    user: {
      id: mockUser.id,
      email: mockUser.email,
      name: mockUser.name,
      role: mockUser.role,
      createdAt: mockUser.createdAt,
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: RefreshTokenService, useValue: mockRefreshTokens },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);

    mockJwtService.sign.mockReturnValue('mock.jwt.token');
    mockJwtService.decode.mockReturnValue({ iat: 1_000, exp: 1_900 });
    mockRefreshTokens.issue.mockResolvedValue('raw-refresh-token');
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('returns both tokens, the access token lifetime in seconds and the user', async () => {
      mockUsersService.validateUser.mockResolvedValue(mockUser);

      const result = await service.login('test@example.com', 'Password123');

      expect(result).toEqual(expectedSession);
      expect(mockUsersService.validateUser).toHaveBeenCalledWith('test@example.com', 'Password123');
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        role: mockUser.role,
      });
      expect(mockRefreshTokens.issue).toHaveBeenCalledWith(mockUser.id);
    });

    it('throws INVALID_CREDENTIALS when credentials are invalid', async () => {
      mockUsersService.validateUser.mockResolvedValue(null);

      const attempt = service.login('test@example.com', 'wrongpassword');

      await expect(attempt).rejects.toThrow(ApiException);
      await expect(attempt).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      await expect(attempt).rejects.toThrow('Invalid email or password');
      expect(mockJwtService.sign).not.toHaveBeenCalled();
      expect(mockRefreshTokens.issue).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('consumes the refresh token and issues a new pair for its owner', async () => {
      mockRefreshTokens.consume.mockResolvedValue(mockUser);

      const result = await service.refresh('old-refresh-token');

      expect(mockRefreshTokens.consume).toHaveBeenCalledWith('old-refresh-token');
      expect(result).toEqual(expectedSession);
      expect(mockRefreshTokens.issue).toHaveBeenCalledWith(mockUser.id);
    });

    it('does not issue anything when the refresh token is rejected', async () => {
      mockRefreshTokens.consume.mockRejectedValue(new Error('rejected'));

      await expect(service.refresh('bad')).rejects.toThrow('rejected');
      expect(mockJwtService.sign).not.toHaveBeenCalled();
      expect(mockRefreshTokens.issue).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes the given refresh token', async () => {
      await service.logout('some-token');

      expect(mockRefreshTokens.revoke).toHaveBeenCalledWith('some-token');
    });

    it('logoutAll revokes every refresh token of the user', async () => {
      await service.logoutAll(7);

      expect(mockRefreshTokens.revokeAllForUser).toHaveBeenCalledWith(7);
    });
  });
});
