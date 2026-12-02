import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Role } from '../prisma/client';
import request from 'supertest';
import { AllExceptionsFilter, AuthGuard, UserNotFoundException } from '../common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * HTTP-level tests: they exercise routing, AuthGuard, ZodValidationPipe, the global
 * exception filter and the controller together, with only UsersService mocked.
 */
describe('UsersController (HTTP)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const usersService = {
    create: vi.fn(),
    findByPage: vi.fn(),
    findOneById: vi.fn(),
    delete: vi.fn(),
  };

  const tokenFor = (sub: number, role: Role = Role.GUEST) =>
    jwtService.sign({ sub, email: `user${sub}@example.com`, role });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret-that-is-at-least-32-characters' })],
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersService },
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

  describe('POST /users/register', () => {
    it('creates a user from the normalized body', async () => {
      usersService.create.mockResolvedValue({ id: 1, email: 'new@example.com', role: Role.GUEST });

      const response = await request(app.getHttpServer())
        .post('/users/register')
        .send({
          email: ' New@Example.com ',
          password: 'a long and unusual passphrase',
          name: 'New',
        })
        .expect(201);

      expect(usersService.create).toHaveBeenCalledWith({
        email: 'new@example.com',
        password: 'a long and unusual passphrase',
        name: 'New',
      });
      expect(response.body).not.toHaveProperty('password');
    });

    it('ignores a client-supplied role (no self-registration as ADMIN)', async () => {
      usersService.create.mockResolvedValue({ id: 1 });

      await request(app.getHttpServer())
        .post('/users/register')
        .send({
          email: 'evil@example.com',
          password: 'a long and unusual passphrase',
          role: 'ADMIN',
        })
        .expect(201);

      expect(usersService.create).toHaveBeenCalledWith({
        email: 'evil@example.com',
        password: 'a long and unusual passphrase',
      });
    });

    it('is public (no token needed)', async () => {
      usersService.create.mockResolvedValue({ id: 1 });

      await request(app.getHttpServer())
        .post('/users/register')
        .send({ email: 'a@example.com', password: 'a long and unusual passphrase' })
        .expect(201);
    });

    it('rejects an invalid body with a generic message', async () => {
      const response = await request(app.getHttpServer())
        .post('/users/register')
        .send({ email: 'not-an-email', password: 'weak' })
        .expect(400);

      expect(response.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
        message: 'Invalid request format. Please check your input',
      });
      expect(response.body.error.details).toEqual([{ path: 'email' }, { path: 'password' }]);
      expect(usersService.create).not.toHaveBeenCalled();
    });
  });

  describe('authentication', () => {
    it.each([
      ['GET', '/users'],
      ['GET', '/users/1'],
      ['DELETE', '/users/1'],
    ])('%s %s requires a token', async (method, url) => {
      await request(app.getHttpServer())[method.toLowerCase() as 'get' | 'delete'](url).expect(401);
    });

    it('rejects a token that is not sent as a Bearer token', async () => {
      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', tokenFor(1))
        .expect(401);
    });

    it('rejects a token signed with another secret', async () => {
      const forged = new JwtService({ secret: 'another-secret-that-is-at-least-32-chars' }).sign({
        sub: 1,
        role: Role.ADMIN,
      });

      await request(app.getHttpServer()).get('/users').set(bearer(forged)).expect(401);
    });
  });

  describe('GET /users', () => {
    it('uses the default pagination', async () => {
      usersService.findByPage.mockResolvedValue({ data: [], pagination: {} });

      await request(app.getHttpServer())
        .get('/users')
        .set(bearer(tokenFor(1)))
        .expect(200);

      expect(usersService.findByPage).toHaveBeenCalledWith(1, 10);
    });

    it('passes validated query values to the service', async () => {
      usersService.findByPage.mockResolvedValue({ data: [], pagination: {} });

      await request(app.getHttpServer())
        .get('/users?page=3&limit=25')
        .set(bearer(tokenFor(1)))
        .expect(200);

      expect(usersService.findByPage).toHaveBeenCalledWith(3, 25);
    });

    it.each(['page=0', 'limit=1001', 'limit=abc'])('rejects ?%s', async (query) => {
      await request(app.getHttpServer())
        .get(`/users?${query}`)
        .set(bearer(tokenFor(1)))
        .expect(400);
    });
  });

  describe('GET /users/:id', () => {
    it('returns the user', async () => {
      usersService.findOneById.mockResolvedValue({ id: 7, email: 'seven@example.com' });

      const response = await request(app.getHttpServer())
        .get('/users/7')
        .set(bearer(tokenFor(1)))
        .expect(200);

      expect(usersService.findOneById).toHaveBeenCalledWith(7);
      expect(response.body).toEqual({ id: 7, email: 'seven@example.com' });
    });

    it('returns a generic 404 when the user does not exist', async () => {
      usersService.findOneById.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .get('/users/7')
        .set(bearer(tokenFor(1)))
        .expect(404);

      expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Resource not found' });
    });

    it.each(['abc', '0', '1.5', '99999999999'])('rejects the id %p with 400', async (id) => {
      await request(app.getHttpServer())
        .get(`/users/${id}`)
        .set(bearer(tokenFor(1)))
        .expect(400);

      expect(usersService.findOneById).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /users/:id', () => {
    it('forbids deleting another user as a non-admin', async () => {
      const response = await request(app.getHttpServer())
        .delete('/users/2')
        .set(bearer(tokenFor(1, Role.STUDENT)))
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');

      expect(usersService.delete).not.toHaveBeenCalled();
    });

    it('lets a user delete their own account', async () => {
      usersService.delete.mockResolvedValue({});

      await request(app.getHttpServer())
        .delete('/users/1')
        .set(bearer(tokenFor(1, Role.STUDENT)))
        .expect(200);

      expect(usersService.delete).toHaveBeenCalledWith(1);
    });

    it('lets an admin delete any user', async () => {
      usersService.delete.mockResolvedValue({});

      const response = await request(app.getHttpServer())
        .delete('/users/2')
        .set(bearer(tokenFor(1, Role.ADMIN)))
        .expect(200);

      expect(usersService.delete).toHaveBeenCalledWith(2);
      expect(response.body).toEqual({ message: 'User deleted successfully' });
    });

    it('returns 404 when the user does not exist', async () => {
      usersService.delete.mockRejectedValue(new UserNotFoundException());

      await request(app.getHttpServer())
        .delete('/users/2')
        .set(bearer(tokenFor(1, Role.ADMIN)))
        .expect(404);
    });
  });

  describe('unexpected errors', () => {
    it('returns a generic 500 without leaking internals', async () => {
      usersService.findOneById.mockRejectedValue(new Error('password authentication failed'));

      const response = await request(app.getHttpServer())
        .get('/users/1')
        .set(bearer(tokenFor(1)))
        .expect(500);

      expect(response.body.error).toEqual({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
      expect(JSON.stringify(response.body)).not.toContain('authentication failed');
    });
  });
});
