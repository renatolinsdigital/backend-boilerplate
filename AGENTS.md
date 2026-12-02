# backend-boilerplate

A NestJS 12 + Prisma 7 + PostgreSQL API with JWT and rotating refresh tokens, Zod validation, rate limiting and a test suite. This file is the map for an agent; `README.md` is the page for a person. Claude Code reads it through `CLAUDE.md`, and any agent that reads `AGENTS.md` gets the same map.

## Stack and commands

| What | Choice |
| --- | --- |
| Runtime | Node 24 (`.nvmrc`), CommonJS app loading ESM-only Nest 12 packages |
| API | NestJS 12, Express, Zod (never class-validator), Swagger from the Zod schemas |
| Data | Prisma 7 (`prisma-client` generator into `src/generated`), PostgreSQL |
| Tests | Vitest 5 + SWC, supertest; integration tests need `TEST_DATABASE_URL` |

```bash
npm run dev        # Nest CLI watch mode
npm run verify     # lint, format, typecheck, tests, tool tests, docs check, dash check, build
npm test           # unit tests (always through this script: see room-tests)
npm run db:up      # local PostgreSQL with Docker Compose (needs Docker)
```

## How an agent works here

1. **Rules** in `.claude/rules/` load every session: ask first, research first, verification, writing style, security, code style, commits, versioning, prompt history, and `palace.md`.
2. **The palace** (`palace.md`) is the map of **rooms**: `room-*.md` files with `paths` frontmatter that load only when a file in their area is read. Start every task by saying `Rooms: ...`, say `Entering room: x` when a read opens an unnamed one, and name the rooms entered in the final reply. Read source with the Read tool: `cat` and `grep` open no room.
3. **Hooks** in `.claude/hooks/` enforce what rules only ask: installs ask (`guard-installs`), secrets stay unread (`protect-secrets`), no em or en dashes (`no-dashes`), prompts are saved locally (`prompt-history`). Git hooks check commit messages and run the fast checks.
4. **Agents** (`code-reviewer`, `security-reviewer`, `best-practice-researcher`) are read-only reviewers. **Skills**: `/add-endpoint`, `/commit`, `/changelog`, `/adr`, `/lesson`.
5. **Decisions** live in `docs/decisions/` (ADRs) and **mistakes already made** in `docs/process/lessons_learned.md`. Read the relevant row before changing that area.

## Non-negotiables

- Ask before installing anything, changing a public contract, bumping the version or leaving the machine (`ask-first.md`).
- Every route needs a token unless `@Public()`; a token is not permission; the client never sets `role`.
- Failures are `{ error: { code, message, details? } }`; unexpected errors are a generic 500 and the real error goes to the log.
- Bug fix: a failing test first. Schema or query change: check it on a real PostgreSQL. Say what you ran and what you did not.
- Conventional Commits. Never `--no-verify`. No em or en dashes.

## Layout

```
src/            users, auth, health, prisma, config, common (errors, guards, pipes, rate limit)
prisma/         schema and migrations; prisma.config.ts is in the root
docs/           by subject: getting-started, architecture, decisions (ADRs), api, security,
                development, process (lessons learned, AI practices, how to write an ADR)
.claude/        rules, hooks (each with a test), agents, skills, settings
scripts/        cross-platform Node helpers (test launcher, port freeing, test database)
```
