import { Throttle } from '@nestjs/throttler';

const ONE_MINUTE_MS = 60_000;

export const RATE_LIMIT_MESSAGE = 'Too many requests. Please try again later';

/**
 * Stricter limit for credential and token endpoints (login, register, refresh), on top of
 * the global limit configured with RATE_LIMIT_MAX / RATE_LIMIT_WINDOW_SECONDS.
 * Counts are per client IP and kept in memory (per process).
 */
export const AUTH_RATE_LIMIT = { limit: 10, ttl: ONE_MINUTE_MS } as const;

export const AuthRateLimit = () => Throttle({ default: AUTH_RATE_LIMIT });
