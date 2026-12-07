import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AllExceptionsFilter } from './common';
import { PrismaService } from './prisma/prisma.service';
import {
  assertSafeTestDatabase,
  describeWithDatabase,
  resetDatabase,
  TEST_DATABASE_URL,
} from './test/database';

const PASSWORD = 'a long and unusual passphrase';

// The whole application (AppModule) over HTTP against a real PostgreSQL: register, login,
// refresh rotation and reuse detection, authorization and cascading deletes.
describeWithDatabase('Application (PostgreSQL, over HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL as string);

    // ConfigModule reads and validates the environment when AppModule is loaded, so set it first
    Object.assign(process.env, {
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'integration-test-secret-at-least-32-characters',
      NODE_ENV: 'test',
      LOG_LEVEL: 'error',
      RATE_LIMIT_MAX: '100000',
    });
    const { AppModule } = await import('./app.module');

    // A new app per test also resets the in-memory rate limit counters
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.useLogger(false);
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    prisma = app.get(PrismaService);
    await resetDatabase(prisma);
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function register(email: string) {
    const response = await http()
      .post('/users/register')
      .send({ email, password: PASSWORD, name: 'Test' })
      .expect(201);
    return response.body as { id: number; email: string };
  }

  async function login(email: string) {
    const response = await http()
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return response.body as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: { id: number; role: string };
    };
  }

  async function makeAdmin(email: string) {
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
  }

  it('is ready once the database answers', async () => {
    const response = await http().get('/ready').expect(200);

    expect(response.body).toEqual({ status: 'ready', services: { database: 'connected' } });
  });

  it('registers a GUEST without exposing the password, and ignores a client-sent role', async () => {
    const response = await http()
      .post('/users/register')
      .send({ email: 'ana@example.com', password: PASSWORD, role: 'ADMIN' })
      .expect(201);

    expect(response.body).toMatchObject({ email: 'ana@example.com', role: 'GUEST' });
    expect(response.body).not.toHaveProperty('password');
  });

  it('answers a duplicate registration with the generic REGISTRATION_FAILED', async () => {
    await register('ana@example.com');

    const response = await http()
      .post('/users/register')
      .send({ email: 'ana@example.com', password: PASSWORD })
      .expect(400);

    expect(response.body.error.code).toBe('REGISTRATION_FAILED');
  });

  it('logs in, then reads protected data with the access token', async () => {
    await register('ana@example.com');
    const session = await login('ana@example.com');

    expect(session.expires_in).toBeGreaterThan(0);

    const list = await http().get('/users').set(bearer(session.access_token)).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(JSON.stringify(list.body)).not.toContain('password');
  });

  it('refuses wrong credentials and unknown users with the same answer', async () => {
    await register('ana@example.com');

    const wrong = await http()
      .post('/auth/login')
      .send({ email: 'ana@example.com', password: 'the wrong passphrase!' })
      .expect(401);
    const unknown = await http()
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD })
      .expect(401);

    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rotates the refresh token: each one works once', async () => {
    await register('ana@example.com');
    const first = await login('ana@example.com');

    const rotated = await http()
      .post('/auth/refresh')
      .send({ refresh_token: first.refresh_token })
      .expect(200);

    expect(rotated.body.refresh_token).not.toBe(first.refresh_token);
    await http().get('/users').set(bearer(rotated.body.access_token)).expect(200);
  });

  it('treats reuse of a rotated refresh token as theft and ends every session', async () => {
    await register('ana@example.com');
    const first = await login('ana@example.com');
    const rotated = await http()
      .post('/auth/refresh')
      .send({ refresh_token: first.refresh_token })
      .expect(200);

    // The attacker replays the old token...
    const replay = await http()
      .post('/auth/refresh')
      .send({ refresh_token: first.refresh_token })
      .expect(401);
    expect(replay.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    // ...and the legitimate, newer token is revoked as well
    await http()
      .post('/auth/refresh')
      .send({ refresh_token: rotated.body.refresh_token })
      .expect(401);
  });

  it('stores only a hash of the refresh token', async () => {
    await register('ana@example.com');
    const session = await login('ana@example.com');

    const rows = await prisma.refreshToken.findMany();

    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0]?.tokenHash).not.toBe(session.refresh_token);
  });

  it('logout-all revokes the refresh tokens of every session', async () => {
    await register('ana@example.com');
    const phone = await login('ana@example.com');
    const laptop = await login('ana@example.com');

    await http().post('/auth/logout-all').set(bearer(laptop.access_token)).expect(200);

    await http().post('/auth/refresh').send({ refresh_token: phone.refresh_token }).expect(401);
    await http().post('/auth/refresh').send({ refresh_token: laptop.refresh_token }).expect(401);
  });

  it('lets a user delete only their own account, and removes their refresh tokens with it', async () => {
    const ana = await register('ana@example.com');
    const bruno = await register('bruno@example.com');
    const anaSession = await login('ana@example.com');

    await http().delete(`/users/${bruno.id}`).set(bearer(anaSession.access_token)).expect(403);
    await http().delete(`/users/${ana.id}`).set(bearer(anaSession.access_token)).expect(200);

    expect(await prisma.refreshToken.count({ where: { userId: ana.id } })).toBe(0);
    await http()
      .post('/auth/login')
      .send({ email: 'ana@example.com', password: PASSWORD })
      .expect(401);
  });

  it('lets an admin delete anyone, and answers 404 for a user that does not exist', async () => {
    await register('admin@example.com');
    const target = await register('bruno@example.com');
    await makeAdmin('admin@example.com');
    const admin = await login('admin@example.com'); // the role is read at login

    await http().delete(`/users/${target.id}`).set(bearer(admin.access_token)).expect(200);
    const missing = await http()
      .delete(`/users/${target.id}`)
      .set(bearer(admin.access_token))
      .expect(404);

    expect(missing.body.error.code).toBe('NOT_FOUND');
  });
});
