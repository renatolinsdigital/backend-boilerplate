import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppController } from './app.controller';
import { PrismaService } from './prisma/prisma.service';

describe('AppController (health)', () => {
  let app: INestApplication;
  const prisma = { $queryRaw: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { get: () => 'test' } },
      ],
    }).compile();

    app = module.createNestApplication();
    app.useLogger(false);
    await app.init();
  });

  afterAll(() => app.close());
  afterEach(() => jest.resetAllMocks());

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
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

    const response = await request(app.getHttpServer()).get('/').expect(503);

    expect(response.body).toMatchObject({ status: 'error', services: { database: 'error' } });
    expect(logged).toHaveBeenCalledWith('Database health check failed', expect.any(String));
    logged.mockRestore();
  });
});
