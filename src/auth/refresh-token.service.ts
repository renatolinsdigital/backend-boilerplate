import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { ApiException, ErrorCode } from '../common/errors';
import type { Environment } from '../config';
import { PrismaService } from '../prisma/prisma.service';

const TOKEN_BYTES = 48;
const DAY_MS = 24 * 60 * 60 * 1000;
const invalidRefreshToken = () =>
  new ApiException(
    HttpStatus.UNAUTHORIZED,
    ErrorCode.INVALID_REFRESH_TOKEN,
    'Invalid or expired refresh token',
  );

/** Refresh tokens are random (high entropy), so a fast hash is enough to protect them at rest. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Opaque, single-use refresh tokens.
 *
 * - Only the SHA-256 hash is stored; a database leak does not expose usable tokens.
 * - Every use rotates the token (the old one is revoked, a new one is issued).
 * - Presenting an already-used token means it was stolen or replayed, so every session of
 *   that user is revoked (the user has to log in again).
 */
@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  /** Creates a refresh token for the user and returns the raw value (shown only once). */
  async issue(userId: number): Promise<string> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const now = new Date();
    const lifetimeMs = this.config.get('REFRESH_TOKEN_EXPIRES_DAYS', { infer: true }) * DAY_MS;

    // Cheap housekeeping so the table doesn't grow forever without a scheduled job
    await this.prisma.refreshToken.deleteMany({ where: { userId, expiresAt: { lt: now } } });

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: hashRefreshToken(token),
        userId,
        expiresAt: new Date(now.getTime() + lifetimeMs),
      },
    });

    return token;
  }

  /**
   * Validates a refresh token and marks it as used. Returns the owner, read fresh from the
   * database so role changes apply and deleted users cannot renew their session.
   */
  async consume(token: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(token) },
      include: { user: true },
    });

    if (!stored) {
      throw invalidRefreshToken();
    }

    if (stored.revokedAt) {
      // Reuse of a rotated token: assume it leaked and end all sessions of this user
      await this.revokeAllForUser(stored.userId);
      throw invalidRefreshToken();
    }

    if (stored.expiresAt <= new Date()) {
      throw invalidRefreshToken();
    }

    // Atomic compare-and-set: only one concurrent request can consume a given token
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (count !== 1) {
      await this.revokeAllForUser(stored.userId);
      throw invalidRefreshToken();
    }

    return stored.user;
  }

  /** Logout of one session. Unknown or already revoked tokens are ignored on purpose. */
  async revoke(token: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Logout everywhere. */
  async revokeAllForUser(userId: number): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
