import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions, JwtSignOptions } from '@nestjs/jwt';
import type { Environment } from '../config';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RefreshTokenService } from './refresh-token.service';

@Module({
  imports: [
    UsersModule,
    // Global so the global AuthGuard (and any other module) can inject JwtService
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>): JwtModuleOptions => ({
        // JWT_SECRET is validated at startup (min 32 chars), so there is no fallback value
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          // Unchecked: the env schema accepts any string, jsonwebtoken wants a timespan like '15m'
          expiresIn: config.get('JWT_EXPIRES_IN', { infer: true }) as NonNullable<
            JwtSignOptions['expiresIn']
          >,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RefreshTokenService],
  exports: [AuthService],
})
export class AuthModule {}
