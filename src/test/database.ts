import type { ConfigService } from '@nestjs/config';
import { describe } from 'vitest';
import type { Environment } from '../config';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Integration tests run against a real PostgreSQL and only when TEST_DATABASE_URL is set
 * (CI provides one; locally see docs/development/testing.md). Without it they are skipped, not failed.
 */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

export const describeWithDatabase = describe.skipIf(!TEST_DATABASE_URL);

/** These tests delete every row, so refuse any database that is not clearly a test database. */
export function assertSafeTestDatabase(url: string): void {
  const databaseName = new URL(url).pathname.replace(/^\//, '');

  if (!/test/i.test(databaseName)) {
    throw new Error(
      `Refusing to run against database "${databaseName}": integration tests delete all rows, ` +
        'so the name of the test database must contain "test".',
    );
  }
}

export function createTestPrisma(): PrismaService {
  const url = TEST_DATABASE_URL as string;
  assertSafeTestDatabase(url);

  const config = {
    get: (key: string) => (key === 'DATABASE_URL' ? url : undefined),
  } as unknown as ConfigService<Environment, true>;

  return new PrismaService(config);
}

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "RefreshToken", "User" RESTART IDENTITY CASCADE');
}
