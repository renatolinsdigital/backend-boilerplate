import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AllExceptionsFilter, ApiException, AuthGuard, ErrorCode } from '../common';
import { Role } from '../prisma/client';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

/**
 * HTTP-level tests with the real global AuthGuard, validation pipe and exception filter.
 * Rate limiting is covered separately in rate-limit.spec.ts.
 */
describe('AuthController (HTTP)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const authService = {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    logoutAll: vi.fn(),
  };

  const session = { access_token: 'a', refresh_token: 'r', token_type: 'Bearer', expires_in: 900 };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret-that-is-at-least-32-characters' })],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }).compile();

    app = module.createNestApplication();
    app.useLogger(false);
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    jwtService = module.get(JwtService);
  });

  afterAll(() => app.close());
  afterEach(() => vi.resetAllMocks());

  describe('POST /auth/login', () => {
    it('is public and returns the session', async () => {
      authService.login.mockResolvedValue({ ...session, user: { id: 1 } });

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: ' User@Example.com ', password: 'Password123' })
        .expect(200);

      expect(authService.login).toHaveBeenCalledWith('user@example.com', 'Password123');
      expect(response.body).toMatchObject(session);
    });

    it('rejects an invalid body with a generic 400', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nope' })
        .expect(400);

      expect(response.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
        message: 'Invalid request format. Please check your input',
        details: [{ path: 'email' }, { path: 'password' }],
      });
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('returns 401 for bad credentials', async () => {
      authService.login.mockRejectedValue(
        new ApiException(
          HttpStatus.UNAUTHORIZED,
          ErrorCode.INVALID_CREDENTIALS,
          'Invalid email or password',
        ),
      );

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'a@b.com', password: 'wrong' })
        .expect(401);

      expect(response.body.error).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    });
  });

  describe('POST /auth/refresh', () => {
    it('is public and returns a new session', async () => {
      authService.refresh.mockResolvedValue(session);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: 'old-token' })
        .expect(200);

      expect(authService.refresh).toHaveBeenCalledWith('old-token');
      expect(response.body).toEqual(session);
    });

    it('rejects a missing token with 400', async () => {
      await request(app.getHttpServer()).post('/auth/refresh').send({}).expect(400);

      expect(authService.refresh).not.toHaveBeenCalled();
    });

    it('returns 401 when the refresh token is rejected', async () => {
      authService.refresh.mockRejectedValue(
        new ApiException(
          HttpStatus.UNAUTHORIZED,
          ErrorCode.INVALID_REFRESH_TOKEN,
          'Invalid or expired refresh token',
        ),
      );

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: 'reused' })
        .expect(401);

      expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  describe('POST /auth/logout', () => {
    it('is public and revokes the refresh token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .send({ refresh_token: 'some-token' })
        .expect(200);

      expect(authService.logout).toHaveBeenCalledWith('some-token');
      expect(response.body).toEqual({ message: 'Logged out successfully' });
    });
  });

  describe('POST /auth/logout-all', () => {
    it('requires an access token', async () => {
      await request(app.getHttpServer()).post('/auth/logout-all').expect(401);

      expect(authService.logoutAll).not.toHaveBeenCalled();
    });

    it('revokes every session of the authenticated user', async () => {
      const token = jwtService.sign({ sub: 9, email: 'a@b.com', role: Role.GUEST });

      await request(app.getHttpServer())
        .post('/auth/logout-all')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(authService.logoutAll).toHaveBeenCalledWith(9);
    });
  });
});
