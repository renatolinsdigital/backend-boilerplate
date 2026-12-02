# Architecture

How the API is put together. The rules for working in it live in `.claude/rules/`; this page is the map a person reads. Decisions behind the shape are in [decisions/](../process/decision_records.md).

## Modules

`PrismaModule` is global, so every module can inject `PrismaService`. `AuthModule` registers the JWT module globally so the global guard can verify tokens.

```mermaid
flowchart TD
  App["AppModule"] --> Cfg["Config<br/>(validated env)"]
  App --> Log["Logger<br/>(Winston)"]
  App --> Prisma["PrismaModule<br/>(global)"]
  App --> Health["Health<br/>probes"]
  App --> Users["Users"]
  App --> Auth["Auth"]
  Auth -->|"validates users"| Users
  Users --> Prisma
  Auth --> Prisma
  Health --> Prisma
  Prisma --> Db[("PostgreSQL")]
```

Layers go down only: controllers call services, services call Prisma. `src/common` and `src/config` know nothing about features.

## Life of a request

Guards run in the order they are registered in `AppModule`: the rate limiter first, then authentication. A failure at any step goes to the one exception filter.

```mermaid
flowchart TD
  Client["Client"] --> Sec["Helmet and CORS"]
  Sec --> Rate["Rate limit guard<br/>(global)"]
  Rate --> Auth["Auth guard<br/>(global)"]
  Auth --> Pipe["Zod validation pipe"]
  Pipe --> Ctrl["Controller<br/>(role or owner check)"]
  Ctrl --> Svc["Service"]
  Svc --> Db[("PostgreSQL")]
  Svc --> Res["Response"]
  Rate -->|"429"| Filter["Exception filter"]
  Auth -->|"401"| Filter
  Pipe -->|"400"| Filter
  Ctrl -->|"403 or 404"| Filter
  Svc -->|"any other error"| Filter
```

A route marked `@Public()` skips the auth guard. The filter answers every failure as `{ error: { code, message, details? } }` ([api_errors.md](../api/errors.md)).

## Login, refresh and replay

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant A as API
  participant D as Database
  C->>A: POST /auth/login
  A->>D: find user, verify password
  A->>D: store refresh token hash
  A-->>C: access token + refresh token
  Note over C,A: access token lasts 15 min
  C->>A: POST /auth/refresh
  A->>D: revoke old, issue new (atomic)
  A-->>C: new token pair
  C->>A: replay of the old refresh token
  A->>D: revoke all user sessions
  A-->>C: 401 INVALID_REFRESH_TOKEN
```

Unknown email and wrong password give the same answer, and the API verifies against a dummy hash for an unknown email, so timing does not reveal which accounts exist.

## Life of a refresh token

```mermaid
stateDiagram-v2
  [*] --> Active: issued at login
  Active --> Revoked: used once (rotated)
  Active --> Revoked: logout
  Active --> Expired: after 30 days
  Revoked --> [*]: replay revokes all
  Expired --> [*]
```

A revoked row is kept on purpose: it is how a replayed token is recognised. Rows disappear with their user (`ON DELETE CASCADE`), and a user's expired rows are pruned at that user's next login.

## Data model

```mermaid
erDiagram
  USER ||--o{ REFRESH_TOKEN : "owns"
  USER {
    int id PK
    string email UK
    string name
    string password "Argon2id hash"
    enum role "default GUEST"
    datetime createdAt
  }
  REFRESH_TOKEN {
    int id PK
    string tokenHash UK "SHA-256"
    int userId FK
    datetime expiresAt
    datetime revokedAt
    datetime createdAt
  }
```

`password` is omitted from every query unless a query asks for it (`omit: { password: false }`, used only when logging in). Roles: `ADMIN`, `STUDENT`, `TEACHER`, `STAFF`, `GUEST`.

## Stack

| Part | Choice |
| --- | --- |
| Runtime | Node 24, CommonJS app loading ESM-only Nest 12 packages ([ADR 0005](../decisions/0005-nest12-vitest-node24.md)) |
| API | NestJS 12 on Express, Zod for validation and for the Swagger bodies |
| Data | Prisma 7 with the `prisma-client` generator, PostgreSQL ([ADR 0003](../decisions/0003-prisma-client-generator.md)) |
| Auth | JWT access tokens, opaque rotating refresh tokens, Argon2id ([ADR 0001](../decisions/0001-refresh-tokens.md), [0004](../decisions/0004-argon2id.md)) |
| Hardening | Helmet, CORS allowlist, rate limiting, generic errors |
| Tests | Vitest 5 and supertest; PostgreSQL integration tests in CI |
| Quality | strict TypeScript 6, ESLint 10, Prettier, Husky, GitHub Actions |
