import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

const ALLOW_ALL = '*';

export function parseCorsOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Builds the CORS options from a list of allowed origins.
 *
 * "*" allows every origin but disables credentials: reflecting arbitrary origins together
 * with `credentials: true` would let any website make authenticated browser requests.
 */
export function buildCorsOptions(allowedOrigins: string[]): CorsOptions {
  const allowAll = allowedOrigins.includes(ALLOW_ALL);

  return {
    origin: allowAll
      ? ALLOW_ALL
      : (origin, callback) => {
          // Requests without an Origin header (mobile apps, curl, Postman) are not browser CORS requests
          callback(null, !origin || allowedOrigins.includes(origin));
        },
    credentials: !allowAll,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Accept,Authorization',
    maxAge: 3600,
  };
}
