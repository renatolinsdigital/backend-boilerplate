import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Fallback lets `prisma generate` run without a database (e.g. in CI).
// Migrations should always run with DATABASE_URL set explicitly.
const DEFAULT_DATABASE_URL =
  'postgresql://postgres:postgres@localhost:5432/boilerplate_db?schema=public';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL },
});
