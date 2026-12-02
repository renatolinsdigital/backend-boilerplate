# Modules

Application module structure.

## App Module

- Root module importing all feature modules
- Loads and validates the environment (`ConfigModule` + `src/config`)
- Imports the health module (`GET /health`, `/ready` and `/`)
- Registers the global guards in order: rate limiting (`ThrottlerGuard`), then authentication (`AuthGuard`)
- The global exception filter, Helmet, CORS, Swagger and shutdown hooks are configured in `main.ts`

## Config

- `src/config/env.validation.ts`: Zod schema and types for every environment variable
- Read values through `ConfigService<Environment, true>` (typed), not `process.env`

## Prisma Module

- Global module: provides `PrismaService` everywhere
- PostgreSQL driver adapter for Prisma v7
- Omits `User.password` from all queries by default
- Connects on init and disconnects on shutdown
- The generated client lives in `src/generated/prisma` (git-ignored); import it through `src/prisma/client.ts`

## Users Module

- Registration, listing, lookup and deletion
- `PasswordService`: Argon2id hashing, legacy bcrypt verification and rehash on login
- Zod schemas (`users.schemas.ts`)
- Exports `UsersService` for the Auth module

## Health Module

- `GET /health` liveness (no dependencies), `GET /ready` readiness (database), `GET /` status page
- Public and exempt from rate limiting

## Auth Module

- JWT access tokens (secret and expiry come from validated config)
- `RefreshTokenService`: opaque, hashed, single-use refresh tokens with reuse detection
- Endpoints: login, refresh, logout, logout-all
- Uses `UsersService` to validate credentials
- Registers `JwtModule` globally so `AuthGuard` can be used in any module

## Common

- **Guards:** `AuthGuard` (global; Bearer token verification)
- **Decorators:** `@Public()` (opt a route out of authentication), `@CurrentUser()` (the verified JWT payload)
- **Rate limiting:** `@AuthRateLimit()` for credential endpoints
- **Security:** `applySecurityHeaders` (Helmet)
- **Pipes:** `ZodValidationPipe`
- **Errors:** `AllExceptionsFilter`, `ApiException`, `ErrorCode`, `UserNotFoundException` ([api_errors.md](../api/errors.md))
- **Swagger:** `@ZodApiBody()` helper
- **Logger:** Winston configuration (`createWinstonOptions`)
- **CORS / app info:** `buildCorsOptions`, `APP_VERSION`
