import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppController } from './app.controller';
import { AuthGuard } from './common';
import { PrismaService } from './prisma/prisma.service';

describe('AppController (health)', () => {
  let app: INestApplication;
  const prisma = { $queryRaw: vi.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret-that-is-at-least-32-characters' })],
      controllers: [AppController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { get: () => 'test' } },
        // Same global guard as AppModule: the health check must stay reachable without a token
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }).compile();

    app = module.createNestApplication();
    app.useLogger(false);
    await app.init();
  });

  afterAll(() => app.close());
  afterEach(() => vi.resetAllMocks());

  it('returns 200 and status "ok" when the database answers', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const response = await request(app.getHttpServer()).get('/').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      environment: 'test',
      services: { database: 'connected' },
    });
    expect(response.body.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(response.body.uptime).toMatch(/^(\d+d )?(\d+h )?(\d+m )?\d+s$/);
  });

  it('returns 503 and logs the cause when the database is unreachable', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

    const response = await request(app.getHttpServer()).get('/').expect(503);

    expect(response.body).toMatchObject({ status: 'error', services: { database: 'error' } });
    expect(logged).toHaveBeenCalledWith('Database health check failed', expect.any(String));
    logged.mockRestore();
  });
});
