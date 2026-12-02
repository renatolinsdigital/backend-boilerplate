# Hardening

The protections around the API: rate limiting, security headers, input validation, the database, secrets, CORS and error handling. How callers authenticate is in [Authentication](authentication.md).

## Rate Limiting

Provided by `@nestjs/throttler`, counted per client IP:

- **Global:** `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_SECONDS` (100 per 60 s by default)
- **Credential endpoints** (`login`, `register`, `refresh`, marked with `@AuthRateLimit()`): 10 per minute

Exceeding a limit returns `429` with a `Retry-After` header. Counters live in memory, so with several instances each has its own count; use a shared store (for example Redis) when you scale out.

**Behind a reverse proxy** set `TRUST_PROXY` to the number of proxies in front of the app. Without it every client looks like the proxy's IP and they all share one limit; with too high a value clients can spoof their IP through `X-Forwarded-For`.

## Security Headers

[Helmet](https://helmetjs.github.io/) sets the standard headers on every response (HSTS, `X-Content-Type-Options`, `X-Frame-Options`, Content-Security-Policy, and removes `X-Powered-By`). Swagger UI needs inline scripts, so only the Content-Security-Policy is skipped for `/swagger`.

**Swagger** is enabled outside production and disabled in production unless `SWAGGER_ENABLED=true`.

## Input Validation

**Zod Schemas** validate every body, path parameter and query string through `ZodValidationPipe`.

**Protects against:**

- SQL Injection (Prisma parameterization)
- Invalid data types and out-of-range values (schema validation)
- Mass assignment (unknown fields are stripped, e.g. a client-sent `role`)

**Not done:** inputs are validated and trimmed, not HTML-sanitized. The API only returns JSON; escaping output (XSS protection) is the job of whatever renders the data.

See [Zod Validation](../api/validation.md) for details.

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

All variables are validated at startup with Zod (`src/config/env.validation.ts`); the app refuses to start on invalid config. See [Setup](../getting-started/setup.md#environment-variables) for the full table.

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

**Settings** (in [cors.ts](../../src/common/cors.ts)):

- credentials: `true` for a list of origins, `false` for `*` (reflecting any origin together with credentials would let any site make authenticated browser requests)
- methods: `GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS`
- allowedHeaders: `Content-Type,Accept,Authorization`
- maxAge: 3600 seconds

**Common Issues:**

- Browser says the origin is not allowed → add it to `CORS_ORIGINS` and restart (a disallowed origin simply receives no CORS headers)
- Works in Postman but not in the browser → CORS is browser-enforced only

## Error Handling

**Global exception filter** ([all-exceptions.filter.ts](../../src/common/errors/all-exceptions.filter.ts)):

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

**Format** (every code is in [api_errors.md](../api/errors.md)):

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Invalid request format. Please check your input",
    "details": [{ "path": "email" }]
  }
}
```
