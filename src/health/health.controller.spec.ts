import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AuthGuard } from '../common';
import { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let app: INestApplication;
  const prisma = { $queryRaw: vi.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        JwtModule.register({ secret: 'test-secret-that-is-at-least-32-characters' }),
        // A limit of 1 proves the probes are exempt: more than one call per test would be a 429
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1 }]),
      ],
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { get: () => 'test' } },
        // The same global guards as AppModule: probes must stay reachable without a token
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }).compile();

    app = module.createNestApplication();
    app.useLogger(false);
    await app.init();
  });

  afterAll(() => app.close());
  afterEach(() => vi.resetAllMocks());

  describe('GET /health (liveness)', () => {
    it('answers ok with the version and never touches the database', async () => {
      const response = await request(app.getHttpServer()).get('/health').expect(200);

      expect(response.body).toMatchObject({ status: 'ok' });
      expect(response.body.version).toMatch(/^\d+\.\d+\.\d+/);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('stays up while the database is down', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

      await request(app.getHttpServer()).get('/health').expect(200);
    });

    it('is not rate limited', async () => {
      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer()).get('/health').expect(200);
      }
    });
  });

  describe('GET /ready (readiness)', () => {
    it('returns 200 when the database answers', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

      const response = await request(app.getHttpServer()).get('/ready').expect(200);

      expect(response.body).toEqual({ status: 'ready', services: { database: 'connected' } });
    });

    it('returns 503 while the database is unreachable, so traffic is routed elsewhere', async () => {
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

      const response = await request(app.getHttpServer()).get('/ready').expect(503);

      expect(response.body).toEqual({ status: 'not_ready', services: { database: 'error' } });
      expect(logged).toHaveBeenCalledWith('Database health check failed', expect.any(String));
    });
  });

  describe('GET / (status page)', () => {
    it('returns 200 and status "ok" when the database answers', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

      const response = await request(app.getHttpServer()).get('/').expect(200);

      expect(response.body).toMatchObject({
        status: 'ok',
        environment: 'test',
        services: { database: 'connected' },
      });
      expect(response.body.uptime).toMatch(/^(\d+d )?(\d+h )?(\d+m )?\d+s$/);
    });

    it('returns 503 and status "error" when the database is unreachable', async () => {
      vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

      const response = await request(app.getHttpServer()).get('/').expect(503);

      expect(response.body).toMatchObject({ status: 'error', services: { database: 'error' } });
    });
  });
});
