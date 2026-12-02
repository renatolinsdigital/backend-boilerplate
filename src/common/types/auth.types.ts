import type { Request } from 'express';
import type { Role } from '../../prisma/client';

/** Claims stored in the access token. `iat`/`exp` are added by the JWT library. */
export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
  iat?: number;
  exp?: number;
}

/** Request after AuthGuard has verified the token. */
export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}
