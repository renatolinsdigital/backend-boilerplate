import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ApiException, ErrorCode } from '../errors';
import type { AuthenticatedRequest, JwtPayload } from '../types';

/**
 * Registered globally (APP_GUARD in AppModule): every route requires a valid
 * `Authorization: Bearer <token>` unless it is marked with @Public().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        'Authorization token is missing',
      );
    }

    try {
      // Verifies signature and expiry using the secret from the global JwtModule config
      (request as AuthenticatedRequest).user = await this.jwtService.verifyAsync<JwtPayload>(token);
      return true;
    } catch {
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_TOKEN,
        'Invalid or expired token',
      );
    }
  }

  /** Expects `Authorization: Bearer <token>`; any other scheme is rejected. */
  private extractBearerToken(request: Request): string | undefined {
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
  }
}
