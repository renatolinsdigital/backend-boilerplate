import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { applySecurityHeaders } from './security';

@Controller()
class TestController {
  @Get('api')
  api() {
    return { ok: true };
  }

  @Get('swagger/ui')
  swaggerUi() {
    return 'swagger';
  }
}

describe('applySecurityHeaders', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [TestController] }).compile();

    app = module.createNestApplication();
    app.useLogger(false);
    applySecurityHeaders(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('sets the Helmet defaults on API routes, including a Content-Security-Policy', async () => {
    const { headers } = await request(app.getHttpServer()).get('/api').expect(200);

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['strict-transport-security']).toBeDefined();
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['x-powered-by']).toBeUndefined();
  });

  it('skips only the Content-Security-Policy for Swagger UI', async () => {
    const { headers } = await request(app.getHttpServer()).get('/swagger/ui').expect(200);

    expect(headers['content-security-policy']).toBeUndefined();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });
});
