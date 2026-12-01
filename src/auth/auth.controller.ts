import { Body, Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodApiBody, ZodValidationPipe } from '../common';
import { LoginDto, loginSchema } from '../users/users.schemas';
import { AuthService } from './auth.service';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login' })
  @ZodApiBody(loginSchema)
  @ApiResponse({
    status: 200,
    description: 'Login successful, returns a JWT access token and the user',
    schema: {
      type: 'object',
      properties: {
        access_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
        token_type: { type: 'string', example: 'Bearer' },
        expires_in: { type: 'number', example: 604800, description: 'Lifetime in seconds' },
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
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized - invalid credentials' })
  async login(@Body(new ZodValidationPipe(loginSchema)) { email, password }: LoginDto) {
    const result = await this.authService.login(email, password);

    // Log the id, not the email: emails are personal data
    this.logger.log(`User logged in successfully: id=${result.user.id}`);

    return result;
  }
}
