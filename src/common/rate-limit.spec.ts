import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AllExceptionsFilter } from './errors';
import { AUTH_RATE_LIMIT, AuthRateLimit, RATE_LIMIT_MESSAGE } from './rate-limit';

@Controller('limited')
class LimitedController {
  @Get('plain')
  plain() {
    return { ok: true };
  }

  @AuthRateLimit()
  @Get('auth')
  auth() {
    return { ok: true };
  }
}

describe('rate limiting', () => {
  const GLOBAL_LIMIT = 3;
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60_000, limit: GLOBAL_LIMIT }],
          errorMessage: RATE_LIMIT_MESSAGE,
        }),
      ],
      controllers: [LimitedController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();

    app = module.createNestApplication();
    app.useLogger(false);
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(() => app.close());

  const hit = (path: string) => request(app.getHttpServer()).get(path);

  it('applies the global limit, then answers 429 in the standard error shape', async () => {
    for (let i = 0; i < GLOBAL_LIMIT; i++) {
      await hit('/limited/plain').expect(200);
    }

    const response = await hit('/limited/plain').expect(429);

    expect(response.body).toMatchObject({
      statusCode: 429,
      message: RATE_LIMIT_MESSAGE,
      error: 'Too Many Requests',
    });
  });

  it('applies the stricter @AuthRateLimit() limit to credential routes', async () => {
    for (let i = 0; i < AUTH_RATE_LIMIT.limit; i++) {
      await hit('/limited/auth').expect(200);
    }

    await hit('/limited/auth').expect(429);
  });

  it('sets the standard rate limit headers', async () => {
    const response = await request(app.getHttpServer()).get('/limited/auth');

    expect(response.headers).toHaveProperty('retry-after');
  });
});
