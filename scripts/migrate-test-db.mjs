/**
 * Applies the migrations to the integration-test database (TEST_DATABASE_URL).
 *
 * Why a script: `prisma migrate deploy` reads DATABASE_URL, which in a developer's shell or
 * .env points at the real development database. This runs it with DATABASE_URL replaced by
 * TEST_DATABASE_URL, in the same way on Windows, macOS and Linux, and refuses any database
 * whose name does not contain "test".
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const testUrl = process.env.TEST_DATABASE_URL;

if (!testUrl) {
  console.error('TEST_DATABASE_URL is not set (see docs/development/testing.md).');
  process.exit(1);
}

const databaseName = new URL(testUrl).pathname.replace(/^\//, '');
if (!/test/i.test(databaseName)) {
  console.error(
    `Refusing to migrate "${databaseName}": the name of a test database must contain "test".`,
  );
  process.exit(1);
}

const prismaCli = path.join(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: testUrl },
});

process.exit(result.status ?? 1);
