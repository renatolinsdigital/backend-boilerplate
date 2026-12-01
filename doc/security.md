# Security

Security implementation including authentication (JWT + refresh tokens), authorization, rate limiting, security headers, password hashing, input validation, and CORS configuration.

## Authentication

**Access token (JWT)** - short-lived (15 minutes by default, `JWT_EXPIRES_IN`), stateless.

```json
{
  "sub": 1,
  "email": "user@example.com",
  "role": "GUEST",
  "iat": 1234567890,
  "exp": 1234567890
}
```

**Refresh token** - opaque random value (not a JWT), valid for `REFRESH_TOKEN_EXPIRES_DAYS` (30 by default). Only its SHA-256 hash is stored in the `RefreshToken` table, so a database leak does not expose usable tokens.

**Flow:**

1. `POST /auth/login` with credentials returns `access_token`, `refresh_token`, `expires_in` (seconds) and the user.
2. Send the access token as `Authorization: Bearer <token>` (other schemes and bare tokens are rejected).
3. When it expires (401), call `POST /auth/refresh` with the refresh token. You get a **new pair**; the refresh token you sent is now invalid (single use / rotation). The user and role are re-read from the database, so role changes apply and deleted users cannot renew.
4. `POST /auth/logout` revokes one refresh token; `POST /auth/logout-all` (needs an access token) revokes every session of the user.

**Reuse detection:** presenting a refresh token that was already used means it leaked or was replayed, so **all sessions of that user are revoked** and they must log in again. The same happens if two requests race to use one token, so clients should refresh from a single place (not from several tabs at once).

**Every route requires a token by default.** `AuthGuard` is global; routes opt out with `@Public()` (register, login, refresh, logout, health check). A forgotten decorator can therefore only make a route _more_ protected, never exposed. The verified payload is available in handlers through `@CurrentUser()`.

**Known limitation:** an access token cannot be revoked before it expires (it is stateless). After `logout`, a stolen access token still works for up to `JWT_EXPIRES_IN`; keep that short.

## Authorization

- **Registration always creates a `GUEST`.** `role` is not accepted by `POST /users/register`; unknown fields are stripped by the Zod schema.
- **Deleting a user** (`DELETE /users/:id`) is allowed for admins, or for a user deleting their own account.
- **Creating the first admin** is done directly in the database. Log in again afterwards (the role is embedded in the access token and re-read on refresh):

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@example.com';
```

For a reusable `@Roles()` decorator and guard, see [Extending](extending.md).

## Rate Limiting

Provided by `@nestjs/throttler`, counted per client IP:

- **Global:** `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_SECONDS` (100 per 60 s by default)
- **Credential endpoints** (`login`, `register`, `refresh`, marked with `@AuthRateLimit()`): 10 per minute

Exceeding a limit returns `429` with a `Retry-After` header. Counters live in memory, so with several instances each has its own count; use a shared store (for example Redis) when you scale out.

**Behind a reverse proxy** set `TRUST_PROXY` to the number of proxies in front of the app. Without it every client looks like the proxy's IP and they all share one limit; with too high a value clients can spoof their IP through `X-Forwarded-For`.

## Security Headers

[Helmet](https://helmetjs.github.io/) sets the standard headers on every response (HSTS, `X-Content-Type-Options`, `X-Frame-Options`, Content-Security-Policy, and removes `X-Powered-By`). Swagger UI needs inline scripts, so only the Content-Security-Policy is skipped for `/swagger`.

**Swagger** is enabled outside production and disabled in production unless `SWAGGER_ENABLED=true`.

## Password Security

**Hashing:** bcryptjs with 10 salt rounds - one-way hashing with unique salts per password

**Password Requirements:**

- Minimum 8 characters
- Maximum 72 bytes (bcrypt silently ignores anything beyond that)
- At least one uppercase letter (A-Z)
- At least one lowercase letter (a-z)
- At least one number (0-9)

**Process:**

- Registration: Hash password before storing - plain text never saved
- Login: Compare submitted password with stored hash using `bcrypt.compare()`. A comparison is also run for unknown emails (against a dummy hash) so response time does not reveal whether an email exists.
- Password hashes are omitted from every Prisma query by default (`omit` option in `PrismaService`); only the login flow opts in.

## Input Validation

**Zod Schemas** validate every body, path parameter and query string through `ZodValidationPipe`.

**Protects against:**

- SQL Injection (Prisma parameterization)
- Invalid data types and out-of-range values (schema validation)
- Mass assignment (unknown fields are stripped, e.g. a client-sent `role`)

**Not done:** inputs are validated and trimmed, not HTML-sanitized. The API only returns JSON; escaping output (XSS protection) is the job of whatever renders the data.

See [Zod Validation](zod_validation.md) for details.

## Database Security

**Prisma ORM:**

- Parameterized queries prevent SQL injection
- Type-safe queries
- Connection pooling (closed on shutdown)

**Models:**

- `User`: unique email, password stored as a hash only, default role GUEST (least privilege)
- `RefreshToken`: token hash only, expiry and revocation timestamps, deleted together with its user (`ON DELETE CASCADE`)
- IDs are sequential integers, so they are guessable. Access control (not ID secrecy) is what protects a resource; switch to UUIDs if you don't want to expose user counts.

**Role Enum:** ADMIN, STUDENT, TEACHER, STAFF, GUEST (enforced at database level)

## Environment Variables

All variables are validated at startup with Zod (`src/config/env.validation.ts`); the app refuses to start on invalid config. See [Setup](setup.md#environment-variables) for the full table.

**Security Notes:**

- `JWT_SECRET`: must be 32+ characters, never commit it, rotate it if it leaks (this signs out every access token). There is no fallback value, and the placeholder in `.env.example` is deliberately too short to start the app. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- `DATABASE_URL`: contains sensitive credentials
- `CORS_ORIGINS`: comma-separated list or `*` (see below)

## CORS Configuration

**Configure Origins:**

```env
# Development
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"

# Production
CORS_ORIGINS="https://myapp.com,https://www.myapp.com"

# Any origin (not recommended). Credentials are automatically disabled.
CORS_ORIGINS="*"
```

**Settings** (in [cors.ts](../src/common/cors.ts)):

- credentials: `true` for a list of origins, `false` for `*` (reflecting any origin together with credentials would let any site make authenticated browser requests)
- methods: `GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS`
- allowedHeaders: `Content-Type,Accept,Authorization`
- maxAge: 3600 seconds

**Common Issues:**

- Browser says the origin is not allowed → add it to `CORS_ORIGINS` and restart (a disallowed origin simply receives no CORS headers)
- Works in Postman but not in the browser → CORS is browser-enforced only

## Error Handling

**Global exception filter** ([all-exceptions.filter.ts](../src/common/errors/all-exceptions.filter.ts)):

- One consistent response shape
- `HttpException`s pass through (their messages are written on purpose)
- Validation errors become a generic 400
- **Any other error (database, driver, bugs) becomes a generic 500**; the real error is only logged server-side
- 5xx are logged with stack traces, 4xx as warnings

**Generic Error Messages:**

The application uses intentionally generic error messages to avoid information disclosure:

- **Not Found**: 404 responses say "Resource not found" instead of exposing which entities exist
- **Validation Errors**: clients get "Invalid request format. Please check your input" instead of the validation rules (the detail is logged at debug level)
- **Authentication Errors**: login does not differentiate between unknown users and wrong passwords, and takes similar time for both; refresh failures (unknown, expired, reused) all return the same message
- **Registration**: a duplicate email returns a generic 400. Note that a successful registration returns 201, so email existence can still be inferred; closing that fully needs an email-verification flow.

**Format:**

```json
{
  "statusCode": 400,
  "message": "Invalid request format. Please check your input",
  "error": "Bad Request",
  "timestamp": "2026-02-15T12:00:00.000Z",
  "path": "/users/register",
  "method": "POST"
}
```

## Security Checklist

A rule without a test is a wish. [Lessons Learned](lessons_learned.md#security) lists the mistake behind each rule and what catches it (a test, CI, or only you).

**Implemented:**

- ✅ Password hashing (bcrypt, 10 rounds) with a 72-byte limit
- ✅ Short-lived JWT access tokens + rotating, hashed, revocable refresh tokens with reuse detection
- ✅ Authentication by default on every route (`AuthGuard` + `@Public()` opt-out)
- ✅ Rate limiting (global, plus stricter on login, register and refresh)
- ✅ Security headers (Helmet)
- ✅ Input validation (Zod schemas) on every endpoint
- ✅ Ownership/role check on delete; no self-assigned roles on registration
- ✅ SQL injection prevention (Prisma)
- ✅ Password hashes never returned (Prisma `omit`)
- ✅ Environment variable validation (no fallback secrets)
- ✅ CORS configuration (credentials disabled for `*`)
- ✅ Generic error messages; internals never sent to clients
- ✅ Login timing equalized for unknown emails
- ✅ Swagger off in production by default
- ✅ Graceful shutdown (database connections are closed)
- ✅ Dependencies audited (`npm audit` reports 0 vulnerabilities)

**Not implemented (decide per project):**

- HTTPS termination, minimal database permissions, monitoring and alerting (infrastructure)
- A shared rate-limit store (Redis) when running several instances
- Email verification and password reset
- Access-token revocation (would need a denylist or very short lifetimes)

## Resources

- [JWT.io](https://jwt.io/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP JWT Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [Prisma Security](https://www.prisma.io/docs/guides/database/advanced-database-hardening)
