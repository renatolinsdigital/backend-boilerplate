# Extending the Project

Recommendations for adding new features.

## Role-Based Access Control

Today the only rule is in `UsersController.delete` (admins can delete anyone, other users only themselves), checked inline with `@CurrentUser()`. `AuthGuard` is already global, so new routes are protected by default. When more routes need role checks, extract a reusable guard:

- Add a `@Roles(...roles)` decorator that stores the allowed roles with `SetMetadata`
- Add a `RolesGuard` that reads that metadata with `Reflector` and compares it to `request.user.role` (set by `AuthGuard`)
- Use both: `@UseGuards(AuthGuard, RolesGuard) @Roles(Role.ADMIN)`
- Register `RolesGuard` as another `APP_GUARD` after `AuthGuard` in `AppModule`, so it applies everywhere and only acts on routes that carry `@Roles()`

## Data Transfer Objects (DTOs)

The project validates with Zod through `ZodValidationPipe`, and the DTO types are inferred from the schemas (`z.infer`). Alternative: NestJS `ValidationPipe` with `class-validator`:

- Install `class-validator` and `class-transformer`
- Create DTO classes with validation decorators
- Enable global validation pipe

## Performance

**Caching:**

- Redis with `@nestjs/cache-manager`
- Cache frequently accessed data
- Set appropriate TTL values

**Rate Limiting:**

- Already in place with `@nestjs/throttler` (global limit, plus `@AuthRateLimit()` on credential endpoints)
- Counters are in memory: with several instances, plug a shared store (for example Redis) into `ThrottlerModule` so limits apply across all of them
- Use `@Throttle()` / `@SkipThrottle()` for per-route exceptions

**Database:**

- Add indexes on frequently queried fields
- Use Prisma select for specific fields only
- Implement cursor-based pagination for large datasets
- Optimize connection pooling

## Monitoring

**Error Tracking:**

- Integrate Sentry for production errors
- Set up error rate alerts

**Metrics:**

- `@nestjs/terminus` for health checks
- Prometheus metrics
- Track response times and request rates

## Adding an Endpoint

1. **Validate:** Zod schema + `ZodValidationPipe` on the body, params and query. Never trust the TypeScript type of `@Body()`.
2. **Protect:** routes require a token by default. Add `@Public()` only if it must be anonymous, and `@AuthRateLimit()` if it handles credentials.
3. **Authorize:** a valid token is not permission. Check role or ownership, and test the "wrong user" case.
4. **Never trust the client** for role, ids or flags, and never return secrets (the Prisma `omit` default hides `password`).
5. **Fail generically:** throw an HTTP/domain exception (e.g. `UserNotFoundException`). No `try/catch` just to rethrow; the global filter formats errors and hides internals.
6. **Document:** `@ZodApiBody(schema)` plus `@ApiResponse`s. New environment variables go in `src/config/env.validation.ts`, never straight from `process.env`.
7. **Test over HTTP** (401, 403, 400 and the happy path), then run the [full check](../process/lessons_learned.md#the-full-check).

The `/add-endpoint` skill walks these steps. Past mistakes behind each are in [Lessons Learned](../process/lessons_learned.md); new error codes follow [api_errors.md](../api/errors.md#adding-a-code).

## Resources

- [NestJS Docs](https://docs.nestjs.com/)
- [Prisma Docs](https://www.prisma.io/docs)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
