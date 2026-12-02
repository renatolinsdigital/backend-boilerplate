import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiException, ErrorCode, type JwtPayload } from '../common';
import type { User } from '../prisma/client';
import { UsersService } from '../users/users.service';
import { RefreshTokenService } from './refresh-token.service';

type SessionUser = Pick<User, 'id' | 'email' | 'name' | 'role' | 'createdAt'>;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.usersService.validateUser(email, password);

    if (!user) {
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_CREDENTIALS,
        'Invalid email or password',
      );
    }

    return this.createSession(user);
  }

  /** Exchanges a refresh token for a new access token and a new refresh token (rotation). */
  async refresh(refreshToken: string) {
    const user = await this.refreshTokenService.consume(refreshToken);
    return this.createSession(user);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokenService.revoke(refreshToken);
  }

  async logoutAll(userId: number): Promise<void> {
    await this.refreshTokenService.revokeAllForUser(userId);
  }

  private async createSession(user: SessionUser) {
    const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const accessToken = this.jwtService.sign(payload);

    // Derive the lifetime from the signed token so it always matches JWT_EXPIRES_IN
    const { iat, exp } =
      this.jwtService.decode<Required<Pick<JwtPayload, 'iat' | 'exp'>>>(accessToken);

    return {
      access_token: accessToken,
      refresh_token: await this.refreshTokenService.issue(user.id),
      token_type: 'Bearer',
      expires_in: exp - iat, // seconds, as in OAuth 2.0
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
      },
    };
  }
}
