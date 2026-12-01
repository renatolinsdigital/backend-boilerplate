# Testing

Unit and HTTP-level testing with Jest, supertest and TypeScript support.

## Quick Start

```bash
npm test              # Run all tests
npm run test:watch   # Watch mode
npm run test:cov     # With coverage report
```

## What is Covered

- **Services** (`*.service.spec.ts`): business logic with a mocked `PrismaService`, including refresh token rotation and reuse detection
- **Schemas, pipe, guard, filter, CORS, env validation**: pure unit tests next to the code
- **Controllers** (`*.controller.spec.ts`): HTTP-level tests with supertest. They boot a small Nest app with the real global `AuthGuard`, pipe and exception filter and only the service mocked, so routing, authentication, validation and error mapping are tested together without a database.
- **Cross-cutting HTTP behavior** (`rate-limit.spec.ts`, `security.spec.ts`): 429 responses and security headers on a throwaway test controller

Nothing in the suite needs a database, so SQL itself is not exercised. Query behavior (unique constraints, cascades, the `omit` option, refresh token queries) only runs against a real PostgreSQL, so check those manually after changing the schema or the queries.

**Coverage report:** `coverage/lcov-report/index.html`  
Test files are `*.spec.ts` next to the source.

## Test Structure

Tests use AAA pattern (Arrange, Act, Assert):

```typescript
describe('Service', () => {
  let service: Service;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [Service],
    }).compile();
    service = module.get<Service>(Service);
  });

  it('should do something', () => {
    const result = service.method('input');
    expect(result).toBe('expected');
  });
});
```

## Mocking Dependencies

```typescript
const mockService = {
  method: jest.fn(),
};

providers: [
  ServiceUnderTest,
  { provide: Dependency, useValue: mockService },
];
```

## HTTP-level Tests

```typescript
import request from 'supertest';

// Register the same global guard as AppModule so the test sees the real behavior
providers: [{ provide: APP_GUARD, useClass: AuthGuard }];

const app = module.createNestApplication();
app.useLogger(false); // keep test output clean
app.useGlobalFilters(new AllExceptionsFilter());
await app.init();

await request(app.getHttpServer()).get('/users').expect(401);
```

Sign test tokens with the `JwtService` from the testing module (see `users.controller.spec.ts`).

## Best Practices

- Use descriptive test names
- Test edge cases and errors. Every security rule needs a test that fails when the rule is broken (e.g. a client-sent `role` is ignored)
- Reset mocks after each test: `afterEach(() => jest.resetAllMocks())`
- Mock external dependencies (database, APIs)
- Keep tests fast and isolated

## Troubleshooting

```bash
npx jest --clearCache        # Clear cache
npm test -- --verbose        # Verbose output
npm test -- file.spec.ts     # Run specific file
```

## Resources

- [Jest Docs](https://jestjs.io/)
- [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
