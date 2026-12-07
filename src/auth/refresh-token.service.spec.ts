import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { RefreshTokenService, hashRefreshToken } from './refresh-token.service';

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;

  const prisma = {
    refreshToken: {
      create: vi.fn(),
      deleteMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  };

  const user = { id: 5, email: 'a@b.com', name: null, role: 'GUEST', createdAt: new Date() };
  const future = () => new Date(Date.now() + 60_000);
  const past = () => new Date(Date.now() - 60_000);
  const createdRow = () => {
    const [call] = prisma.refreshToken.create.mock.calls;
    if (!call) throw new Error('refreshToken.create was not called');
    return call[0].data;
  };
  const stored = (overrides: Record<string, unknown> = {}) => ({
    id: 11,
    userId: user.id,
    tokenHash: 'hash',
    expiresAt: future(),
    revokedAt: null,
    user,
    ...overrides,
  });

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        RefreshTokenService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { get: () => 30 } },
      ],
    }).compile();

    service = module.get(RefreshTokenService);
  });

  afterEach(() => vi.resetAllMocks());

  describe('issue', () => {
    it('stores only the hash and returns the raw token', async () => {
      const token = await service.issue(5);

      const data = createdRow();
      expect(data.tokenHash).toBe(hashRefreshToken(token));
      expect(data.tokenHash).not.toBe(token);
      expect(data.userId).toBe(5);
      expect(token.length).toBeGreaterThanOrEqual(64);
    });

    it('sets the expiry from REFRESH_TOKEN_EXPIRES_DAYS', async () => {
      const before = Date.now();

      await service.issue(5);

      const { expiresAt } = createdRow();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + thirtyDaysMs);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + thirtyDaysMs);
    });

    it('generates a different token every time', async () => {
      expect(await service.issue(5)).not.toBe(await service.issue(5));
    });

    it("deletes the user's expired tokens", async () => {
      await service.issue(5);

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 5, expiresAt: { lt: expect.any(Date) } },
      });
    });
  });

  describe('consume', () => {
    it('revokes the token and returns its owner', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(stored());
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.consume('raw-token');

      expect(result).toBe(user);
      expect(prisma.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: hashRefreshToken('raw-token') },
        include: { user: true },
      });
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 11, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('rejects an unknown token', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.consume('nope')).rejects.toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
      });
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('rejects an expired token without revoking other sessions', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(stored({ expiresAt: past() }));

      await expect(service.consume('old')).rejects.toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('treats reuse of a revoked token as theft and revokes all sessions of the user', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(stored({ revokedAt: past() }));
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 3 });

      await expect(service.consume('replayed')).rejects.toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
      });

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('loses a concurrent race gracefully: only one request can consume a token', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(stored());
      // The compare-and-set finds nothing to update because another request got there first
      prisma.refreshToken.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.refreshToken.updateMany.mockResolvedValueOnce({ count: 2 });

      await expect(service.consume('raced')).rejects.toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
      });

      expect(prisma.refreshToken.updateMany).toHaveBeenLastCalledWith({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('uses the same generic message for every failure', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);
      const unknown = await service.consume('a').catch((e: Error) => e.message);

      prisma.refreshToken.findUnique.mockResolvedValue(stored({ expiresAt: past() }));
      const expired = await service.consume('b').catch((e: Error) => e.message);

      expect(unknown).toBe('Invalid or expired refresh token');
      expect(expired).toBe(unknown);
    });
  });

  describe('revoke', () => {
    it('revokes only a still-active token matching the hash', async () => {
      await service.revoke('raw-token');

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { tokenHash: hashRefreshToken('raw-token'), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('does not throw for an unknown token', async () => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.revoke('unknown')).resolves.toBeUndefined();
    });
  });

  describe('revokeAllForUser', () => {
    it("revokes the user's active tokens", async () => {
      await service.revokeAllForUser(5);

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 5, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
