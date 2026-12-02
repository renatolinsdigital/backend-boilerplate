# BackEnd Boilerplate

A **NestJS 12** API with **Prisma** and **PostgreSQL**. User management, JWT authentication with rotating refresh tokens, rate limiting, strict validation, generic error handling and a test suite that includes a real database. It also carries the rules, hooks and notes that teach an AI assistant (and a new developer) to work in it without repeating old mistakes.

![Print](print/swagger_print.png)

## Main Stack

- **TypeScript 6** - strict
- **Node.js 24** - runtime (CommonJS app, ESM-only Nest packages)
- **NestJS 12** - modules, dependency injection, guards
- **PostgreSQL** and **Prisma 7** - type-safe ORM with migrations

## Tools & Libraries

- **JWT** + opaque refresh tokens - authentication
- **Argon2id** (Node built-in) - password hashing
- **Zod** - validation of requests, environment variables and Swagger bodies
- **Helmet** + **@nestjs/throttler** - security headers and rate limiting
- **Winston** - structured logging
- **Swagger/OpenAPI** - interactive API documentation
- **Vitest** + **supertest** - unit, HTTP-level and database integration tests
- **ESLint**, **Prettier**, **Husky**, **GitHub Actions** - quality gates
- **Docker Compose** - local PostgreSQL (optional)

## Running the project

Check the **[Setup Guide](docs/getting-started/setup.md)**, then open `http://localhost:3000`.

```bash
nvm use                  # Node 24 (.nvmrc)
npm install              # also generates the Prisma client
cp .env.example .env     # then set DATABASE_URL and JWT_SECRET
npm run prisma:migrate
npm run dev
```

## What is implemented

- ✅ JWT access tokens (15 minutes) and rotating refresh tokens: hashed, revocable, with replay detection
- ✅ Every route needs a token by default (`@Public()` to opt out), plus role or ownership checks
- ✅ Argon2id passwords and the NIST policy (15+ characters, no composition rules)
- ✅ Rate limiting (global, stricter on login, register and refresh) and Helmet headers
- ✅ One error shape with stable codes: `{ error: { code, message, details? } }`; unexpected errors never leak
- ✅ Liveness (`/health`) and readiness (`/ready`) probes
- ✅ Environment validated at startup (no fallback secrets), CORS allowlist, Swagger off in production
- ✅ Tests: unit, HTTP-level and PostgreSQL integration tests (run in CI)
- ✅ Strict TypeScript, ESLint, Prettier, Conventional Commits, CI, Dependabot
- ✅ An AI kit: rules, a memory palace of rooms, hooks, reviewer agents and skills

## Development

```bash
# Development
npm run dev          # Nest CLI watch mode (type-checks while you edit)
npm run free         # Kill the process listening on the app port
npm run clean        # Remove everything in .gitignore (node_modules, dist, logs); never deletes .env files

# Build
npm run build        # Compile to dist/
npm start            # Run the build

# Quality (npm run verify runs all of it)
npm run lint && npm run format:check && npm run typecheck
npm test             # Vitest (always through this script: see docs/development/testing.md)
npm run test:cov     # with coverage
npm run test:tools   # tests of the hooks and the Mermaid checker
npm run check:docs   # Mermaid labels
npm run check:dashes # no em or en dashes

# Database
npm run prisma:migrate  # apply migrations in development (-- --name <name> for a new one)
npm run prisma:deploy   # apply migrations in production
npm run db:up           # local PostgreSQL (Docker Compose); db:down stops it
npm run test:db:migrate # migrate the integration-test database
```

## Documentation

Everything is in [`docs/`](docs/), grouped by subject.

**Getting started**

- [Setup](docs/getting-started/setup.md) - installation, environment, troubleshooting

**Architecture**

- [Overview](docs/architecture/overview.md) - modules, request lifecycle, token flows, data model (diagrams)
- [Modules](docs/architecture/modules.md) - what each module owns
- [Decisions](docs/decisions/) - why things are the way they are (ADRs)

**API**

- [Errors](docs/api/errors.md) - the error shape and every code
- [Validation](docs/api/validation.md) - Zod schemas and the pipe

**Security**

- [Authentication](docs/security/authentication.md) - tokens, authorization, passwords
- [Hardening](docs/security/hardening.md) - rate limiting, headers, validation, CORS, errors
- [Checklist](docs/security/checklist.md) - what to review a change against

**Development**

- [Testing](docs/development/testing.md) - Vitest, HTTP tests, the integration database
- [Code quality](docs/development/code_quality.md) - linting, hooks, CI
- [Logging](docs/development/logging.md) - Winston with daily rotation
- [Extending](docs/development/extending.md) - adding endpoints and features

**Process**

- [Lessons learned](docs/process/lessons_learned.md) - mistakes already made and the rule that prevents each one (read before contributing)
- [AI practices](docs/process/ai_practices.md) - rules, the memory palace, hooks, agents and skills
- [Decision records](docs/process/decision_records.md) - how to write an ADR, and the index
- [Changelog](CHANGELOG.md)

## Working with an AI assistant

`AGENTS.md` is the map and `.claude/` holds the kit. In short: rules load every session, **rooms** load only when a file in their area is read, hooks enforce what rules only ask (installs ask first, secrets stay unread, no em or en dashes), and every decision and mistake is written down. Read [AI Practices](docs/process/ai_practices.md) first.
