# Changelog

What an API caller or the owner of this project would notice. The newest work is under `Unreleased`; a version heading is added only when the owner approves a bump (`.claude/rules/versioning.md`).

Version 0.8.0 includes **breaking** changes for clients (the error body, token lifetimes, the password policy, a required header format). The owner chose the number: the `1.0.0` that `package.json` carried before was never tagged or released.

## [Unreleased]

## [0.8.0] - 2026-12-02

### Breaking

- **Error responses have a new shape.** Every failure is now `{ "error": { "code", "message", "details"? } }`. `statusCode`, `timestamp`, `path` and `method` are gone from the body. Clients should branch on `error.code` (see `docs/api/errors.md`).
- **Access tokens last 15 minutes** (they lasted 7 days). Clients must renew them with the new refresh token. `expires_in` in the login response is now a number of seconds.
- **New passwords need 15 to 256 characters** and no longer need an upper case letter, a lower case letter or a digit. Existing accounts are not affected.
- **`Authorization` must be `Bearer <token>`.** A bare token is rejected.
- **Registration no longer accepts `role`.** New users are always `GUEST`.
- **`DELETE /users/:id`** is allowed for admins and for a user deleting their own account only.
- **Node 24.7 or later is required.**

### Added

- Refresh tokens: `POST /auth/refresh` rotates the token (each one works once), `POST /auth/logout` revokes one session, `POST /auth/logout-all` revokes every session of the user. Replaying a used refresh token ends all sessions of that user.
- Rate limiting: 100 requests per minute per client IP, and 10 per minute on login, register and refresh (`429` with `Retry-After`). `TRUST_PROXY` for deployments behind a reverse proxy.
- Probes: `GET /health` (liveness) and `GET /ready` (readiness, `503` while the database is down). `GET /` keeps working.
- Helmet security headers, and Swagger switched off in production unless `SWAGGER_ENABLED=true`.
- New environment variables: `PORT`, `LOG_LEVEL`, `REFRESH_TOKEN_EXPIRES_DAYS`, `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_SECONDS`, `TRUST_PROXY`, `SWAGGER_ENABLED`, `TEST_DATABASE_URL`. All are validated at startup.
- A migration for the `RefreshToken` table: run `npm run prisma:deploy`.
- Docker Compose for a local PostgreSQL, Dependabot and CODEOWNERS.
- An AI kit (rules, a memory palace, hooks, reviewer agents, skills) and the documentation behind it: `docs/process/ai_practices.md`, `docs/architecture/overview.md`, `docs/process/lessons_learned.md`, `docs/decisions/`.

### Changed

- The documentation moved from `doc/` to `docs/` and is grouped by subject (`getting-started`, `architecture`, `decisions`, `api`, `security`, `development`, `process`). The security guide is split into three files, and the root README links into the new folders.
- Passwords are hashed with Argon2id. Existing bcrypt hashes still work and are upgraded the next time that user logs in.
- Login answers an unknown email and a wrong password the same way, and takes about the same time.
- Pagination returns users in a stable order (by id).
- Node 24, NestJS 12, Prisma 7.10, TypeScript 6 and Vitest replace Node 20, NestJS 10, Prisma 7.4, TypeScript 5 and Jest. `npm audit` reports no vulnerabilities (it reported 53).

### Fixed

- `npm start` pointed at a file the build did not create.
- A user ID above the database range returned `500` instead of `400`.
- Unexpected errors no longer send their message (database host names, SQL) to the client.
- `npm run free` killed any process connected to the port, including browsers. It now only stops the listener.
- The `JWT_SECRET` placeholder in `.env.example` passed validation, so the app could run with a publicly known secret. It now fails validation until replaced.
- `npm run clean` no longer deletes `.env` files.

### Security

- Anyone could register as `ADMIN`, and any logged-in user could delete any other user. Both are closed.
- CORS `*` no longer reflects every origin together with credentials.

### Removed

- The legacy validation helpers, `AuthService.verifyToken` and other dead code, the unused Passport packages and `ts-node-dev`.
