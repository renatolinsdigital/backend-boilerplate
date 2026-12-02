---
paths:
  - '**/*.spec.ts'
  - 'src/test/**'
  - 'vitest.config.mts'
  - 'scripts/vitest.mjs'
---

# Room: tests

Depth: `docs/development/testing.md`, ADR 0005.

- Run the suite with `npm test`, not `npx vitest`. The launcher restarts Vitest from an upper-case Windows drive letter: from a `d:\...` shell Vitest 5 loads two copies of itself and every spec dies with "Cannot read properties of undefined (reading 'config')".
- The SWC plugin in `vitest.config.mts` must emit ES modules (the tsconfig says commonjs, which loads a second Vitest) and exists because esbuild does not emit the decorator metadata Nest injection needs.
- Test controllers over HTTP (supertest) with the same global guards as `AppModule`: `{ provide: APP_GUARD, useClass: ThrottlerGuard }`, then `AuthGuard`. A test without them proves a route that production does not have.
- Mocked Prisma says nothing about SQL. Database behavior goes in `*.integration.spec.ts`, wrapped in `describeWithDatabase`, which skips unless `TEST_DATABASE_URL` is set.
- Integration tests delete every row. The database name must contain "test"; `assertSafeTestDatabase` and `scripts/migrate-test-db.mjs` refuse anything else. Never point `TEST_DATABASE_URL` at the development database.
- The integration files share one database and every test truncates it, so Vitest must not run them in parallel: the `integration` project sets `fileParallelism: false` (ADR 0011). If different tests fail on every CI run (a `500` from a foreign key, a `401`, a `404`), suspect this before suspecting the tests.
- `AppModule` reads the environment when it is imported, so the integration suite sets `process.env` first and imports it dynamically.
- The throttler counts per route and per IP for the life of an app. Make a fresh app per test when a test needs many calls to a credential route.
- Name tests as sentences about behavior. Build each test's own data. Reset mocks in `afterEach` (`vi.resetAllMocks()`); `mockImplementation` needs an argument in Vitest.
- A security rule is not done until a test fails when the rule is broken (`verification.md`).
