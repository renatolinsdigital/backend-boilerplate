# Security

Security implementation including JWT authentication, authorization, password hashing, input validation, and CORS configuration.

## Authentication

**JWT Tokens** - Stateless authentication with 7-day expiration (configurable via `JWT_EXPIRES_IN`)

**Token Payload:**

```json
{
  "sub": 1,
  "email": "user@example.com",
  "role": "GUEST",
  "iat": 1234567890,
  "exp": 1234567890
}
```

**Login Flow:**

1. POST credentials to `/auth/login`
2. System validates password with bcrypt
3. Returns JWT token if valid
4. Send the token as `Authorization: Bearer <token>` (other schemes and bare tokens are rejected)

**Protected Routes:** Routes opt in with `@UseGuards(AuthGuard)`. The verified payload is available in handlers through the `@CurrentUser()` decorator.

**Public Endpoints:** `/users/register`, `/auth/login`, `/` (health check)

**Known limitation:** access tokens are long-lived and stateless. There is no refresh token or revocation list, so a deleted user's token (or a token holding an outdated role) stays valid until it expires. Shorten `JWT_EXPIRES_IN` and add refresh tokens if that matters for your project.

## Authorization

- **Registration always creates a `GUEST`.** `role` is not accepted by `POST /users/register`; unknown fields are stripped by the Zod schema.
- **Deleting a user** (`DELETE /users/:id`) is allowed for admins, or for a user deleting their own account.
- **Creating the first admin** is done directly in the database (the role is also stored in the JWT, so log in again afterwards):

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@example.com';
```

For a reusable `@Roles()` decorator and guard, see [Extending](extending.md).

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

**User Model:**

- Unique email constraint
- Password field stores hashes only
- Default role: GUEST (least privilege)
- IDs are sequential integers, so they are guessable. Access control (not ID secrecy) is what protects a resource; switch to UUIDs if you don't want to expose user counts.

**Role Enum:** ADMIN, STUDENT, TEACHER, STAFF, GUEST (enforced at database level)

## Environment Variables

All variables are validated at startup with Zod (`src/config/env.validation.ts`); the app refuses to start on invalid config.

```env
DATABASE_URL="postgresql://user:password@localhost:5432/db"
JWT_SECRET="at-least-32-random-characters"
JWT_EXPIRES_IN="7d"
NODE_ENV="development"
PORT=3000
LOG_LEVEL="debug"
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"
```

**Security Notes:**

- `JWT_SECRET`: must be 32+ characters, never commit it, rotate it if it leaks. There is no fallback value, and the placeholder in `.env.example` is deliberately too short to start the app. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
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
- **Authentication Errors**: login does not differentiate between unknown users and wrong passwords, and takes similar time for both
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

**Implemented:**

- ✅ Password hashing (bcrypt, 10 rounds) with a 72-byte limit
- ✅ JWT authentication (Bearer scheme only)
- ✅ Input validation (Zod schemas) on every endpoint
- ✅ Protected routes (AuthGuard) and ownership/role check on delete
- ✅ No self-assigned roles on registration
- ✅ SQL injection prevention (Prisma)
- ✅ Password hashes never returned (Prisma `omit`)
- ✅ Environment variable validation (no fallback secrets)
- ✅ CORS configuration (credentials disabled for `*`)
- ✅ Generic error messages; internals never sent to clients
- ✅ Login timing equalized for unknown emails
- ✅ Graceful shutdown (database connections are closed)

**Not implemented (recommended before production):**

- Rate limiting (`@nestjs/throttler`), especially on `/auth/login` and `/users/register`
- Helmet security headers
- Refresh tokens / token revocation
- HTTPS termination, minimal database permissions, monitoring and alerting
- Disabling Swagger in production if the API is not public

## Resources

- [JWT.io](https://jwt.io/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Prisma Security](https://www.prisma.io/docs/guides/database/advanced-database-hardening)
