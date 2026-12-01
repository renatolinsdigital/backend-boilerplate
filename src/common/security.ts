import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

const SWAGGER_PATH = '/swagger';

/**
 * Sets security headers (Helmet defaults: HSTS, nosniff, frame protection, CSP, ...).
 * Swagger UI needs inline scripts and styles, so the Content-Security-Policy is skipped
 * for /swagger only. Every other route keeps the full default set.
 */
export function applySecurityHeaders(app: INestApplication): void {
  const defaults = helmet();
  const forSwaggerUi = helmet({ contentSecurityPolicy: false });

  app.use((request: Request, response: Response, next: NextFunction) => {
    const middleware = request.path.startsWith(SWAGGER_PATH) ? forSwaggerUi : defaults;
    middleware(request, response, next);
  });
}
