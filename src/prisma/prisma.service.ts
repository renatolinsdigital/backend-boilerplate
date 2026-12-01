import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Environment } from '../config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService<Environment, true>) {
    super({
      // The adapter owns the connection pool and closes it on $disconnect()
      adapter: new PrismaPg({ connectionString: config.get('DATABASE_URL', { infer: true }) }),
      // Never return password hashes by default. Opt in per query with `omit: { password: false }`.
      omit: { user: { password: true } },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  // Runs on app.close() / shutdown signals (app.enableShutdownHooks() in main.ts)
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
