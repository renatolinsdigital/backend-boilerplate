import { Body, Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthRateLimit,
  CurrentUser,
  JwtPayload,
  Public,
  ZodApiBody,
  ZodValidationPipe,
} from '../common';
import { AuthService } from './auth.service';
import { LoginDto, RefreshTokenDto, loginSchema, refreshTokenSchema } from './auth.schemas';

const sessionResponse = {
  type: 'object',
  properties: {
    access_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
    refresh_token: {
      type: 'string',
      example: 'q3Yw0m8C2F1l...',
      description: 'Single use. Exchange it at POST /auth/refresh for a new pair.',
    },
    token_type: { type: 'string', example: 'Bearer' },
    expires_in: {
      type: 'number',
      example: 900,
      description: 'Access token lifetime in seconds',
    },
    user: {
      type: 'object',
      properties: {
        id: { type: 'number', example: 1 },
        email: { type: 'string', example: 'user@example.com' },
        name: { type: 'string', nullable: true, example: 'John Doe' },
        role: { type: 'string', example: 'GUEST' },
        createdAt: { type: 'string', example: '2026-02-15T12:00:00.000Z' },
      },
    },
  },
};

const loginPipe = new ZodValidationPipe(loginSchema);
const refreshTokenPipe = new ZodValidationPipe(refreshTokenSchema);

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  @Public()
  @AuthRateLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login' })
  @ZodApiBody(loginSchema)
  @ApiResponse({
    status: 200,
    description: 'Login successful: access token, refresh token and the user',
    schema: sessionResponse,
  })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized - invalid credentials' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async login(@Body(loginPipe) { email, password }: LoginDto) {
    const session = await this.authService.login(email, password);

    // Log the id, not the email: emails are personal data
    this.logger.log(`User logged in successfully: id=${session.user.id}`);

    return session;
  }

  @Public()
  @AuthRateLimit()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Renew the session',
    description:
      'Rotates the refresh token: the one sent is invalidated and a new pair is returned. ' +
      'Sending an already used refresh token revokes every session of that user.',
  })
  @ZodApiBody(refreshTokenSchema)
  @ApiResponse({
    status: 200,
    description: 'New access and refresh tokens',
    schema: sessionResponse,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - invalid, expired or reused token' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  refresh(@Body(refreshTokenPipe) { refresh_token }: RefreshTokenDto) {
    return this.authService.refresh(refresh_token);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End this session (revokes the refresh token)' })
  @ZodApiBody(refreshTokenSchema)
  @ApiResponse({ status: 200, description: 'Logged out (also when the token was unknown)' })
  async logout(@Body(refreshTokenPipe) { refresh_token }: RefreshTokenDto) {
    await this.authService.logout(refresh_token);
    return { message: 'Logged out successfully' };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'End every session of the current user' })
  @ApiResponse({ status: 200, description: 'All refresh tokens revoked' })
  @ApiResponse({ status: 401, description: 'Unauthorized - JWT token required' })
  async logoutAll(@CurrentUser() user: JwtPayload) {
    await this.authService.logoutAll(user.sub);
    return { message: 'Logged out of all sessions' };
  }
}
