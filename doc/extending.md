# Extending the Project

Recommendations for adding new features.

## Role-Based Access Control

Today the only rule is in `UsersController.delete` (admins can delete anyone, other users only themselves), checked inline with `@CurrentUser()`. When more routes need role checks, extract a reusable guard:

- Add a `@Roles(...roles)` decorator that stores the allowed roles with `SetMetadata`
- Add a `RolesGuard` that reads that metadata with `Reflector` and compares it to `request.user.role` (set by `AuthGuard`)
- Use both: `@UseGuards(AuthGuard, RolesGuard) @Roles(Role.ADMIN)`
- Optionally make `AuthGuard` global and mark public routes with a `@Public()` decorator, so a forgotten `@UseGuards` can't leave a route open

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

- `@nestjs/throttler` for API rate limiting
- Protect auth endpoints from brute force
- Configure per-route limits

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

## Development Guidelines

When adding features:

- Follow NestJS module pattern
- Add tests for new code
- Update Swagger documentation
- Keep TypeScript `strict` happy (no `any`, narrow `unknown`)
- Validate all inputs with `ZodValidationPipe`
- Throw domain exceptions (e.g. `UserNotFoundException`); the global filter formats them
- Add new environment variables to `src/config/env.validation.ts`
- Protect routes with guards

## Resources

- [NestJS Docs](https://docs.nestjs.com/)
- [Prisma Docs](https://www.prisma.io/docs)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
