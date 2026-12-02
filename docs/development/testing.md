# Testing

Vitest, supertest and a real PostgreSQL for what mocks cannot prove.

## Quick Start

```bash
npm test              # all tests (integration tests skip without TEST_DATABASE_URL)
npm run test:watch    # watch mode
npm run test:cov      # coverage report in coverage/lcov-report/index.html
npm run test:tools    # tests of the hooks and of the Mermaid checker
```

**Always run tests through `npm test`.** It starts Vitest from an upper-case Windows drive letter: from a `d:\...` shell, Vitest 5 loads two copies of itself and every spec fails with "Cannot read properties of undefined (reading 'config')". On macOS and Linux it changes nothing.

## What is covered

| Kind | Files | Needs | Proves |
| --- | --- | --- | --- |
| Unit | `*.spec.ts` (schemas, pipe, guard, filter, CORS, env, password, services) | nothing | Logic, with Prisma mocked |
| HTTP | `*.controller.spec.ts`, `rate-limit.spec.ts`, `security.spec.ts` | nothing | Routing, the global guards, validation and the error shape together |
| Integration | `*.integration.spec.ts` | PostgreSQL | Real queries: unique constraints, error mapping, `omit`, ordering, refresh rotation, cascades |
| Tools | `.claude/hooks/*.test.mjs`, `scripts/*.test.mjs` | nothing | The hooks and the Mermaid checker |

## Integration tests

Mocked Prisma says nothing about SQL, so database behavior has its own tests. They run only when `TEST_DATABASE_URL` is set and are skipped (not failed) otherwise. **They delete every row**, so the database name must contain "test"; the helper and the migration script refuse anything else. Because every test truncates the same database, the integration files run **one at a time** (a separate Vitest project, [ADR 0011](../decisions/0011-integration-files-run-serially.md)); unit tests still run in parallel.

**In CI** it is automatic: a `postgres:18-alpine` service container, `npm run test:db:migrate`, then `npm test`.

**Locally** (needs Docker):

```bash
npm run db:up                                   # PostgreSQL on 127.0.0.1:5432, creates boilerplate_test
export TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/boilerplate_test?schema=public"
npm run test:db:migrate                         # apply the migrations to the test database
npm test                                        # now the integration tests run too
```

In PowerShell use `$env:TEST_DATABASE_URL = "..."`. Never point it at the development database.

## HTTP-level tests

They boot a small Nest app with the real global guards, pipe and exception filter, and mock only the service. Register the same guards as `AppModule`, or the test checks a route production does not have:

```typescript
import request from 'supertest';

const module = await Test.createTestingModule({
  imports: [JwtModule.register({ secret: 'test-secret-that-is-at-least-32-characters' })],
  controllers: [UsersController],
  providers: [
    { provide: UsersService, useValue: usersService },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
}).compile();

const app = module.createNestApplication();
app.useLogger(false); // keep test output clean
app.useGlobalFilters(new AllExceptionsFilter());
await app.init();

await request(app.getHttpServer()).get('/users').expect(401);
```

Sign test tokens with the `JwtService` from the testing module (see `users.controller.spec.ts`).

## Writing tests

- Name them as sentences about behavior: `it('keeps a refresh token single use')`.
- Each test builds its own data. Reset mocks after each test: `afterEach(() => vi.resetAllMocks())`.
- Every security rule needs a test that fails when the rule is broken: 401, 403 for the wrong user, 400, 429, the generic 500, a client-sent `role` ignored.
- A bug fix starts with a failing test, then the fix.
- `mockImplementation` needs an argument in Vitest: `.mockImplementation(() => undefined)`.

## How Vitest is set up

- `vitest.config.mts` uses `unplugin-swc`: Vitest's default (esbuild) does not emit the decorator metadata Nest injection needs. The plugin must emit ES modules.
- Tests run in `TZ=America/Sao_Paulo`, so local-time date bugs fail on every machine.
- Why Vitest and not Jest: [ADR 0005](../decisions/0005-nest12-vitest-node24.md).

## Troubleshooting

```bash
npm test -- src/users          # only this folder
npm test -- -t "refresh"       # only tests whose name matches
npx vitest --version
```

## Resources

- [Vitest](https://vitest.dev/)
- [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
