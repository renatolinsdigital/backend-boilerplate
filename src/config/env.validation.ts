import { z } from 'zod';

export const DEFAULT_CORS_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://[::1]:3000',
  'http://localhost:3001',
].join(',');

/**
 * Single source of truth for every environment variable the app reads.
 * Validated once at startup (see ConfigModule.forRoot in AppModule) so the app fails fast.
 */
export const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  // Access tokens are short-lived; clients renew them with a refresh token
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  // Global rate limit: at most RATE_LIMIT_MAX requests per client IP per window
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(60),
  // Number of reverse proxies in front of the app (0 = none). Needed for correct client IPs.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Swagger UI at /swagger. Defaults to on outside production.
  SWAGGER_ENABLED: z.stringbool().optional(),
  // Comma-separated list of allowed origins, or "*" (not recommended for production)
  CORS_ORIGINS: z.string().default(DEFAULT_CORS_ORIGINS),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).optional(),
});

export type Environment = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Environment {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const errors = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(', ');
    throw new Error(`Environment validation failed: ${errors}`);
  }

  return parsed.data;
}
