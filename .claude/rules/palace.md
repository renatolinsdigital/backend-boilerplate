# Palace

Loaded every session. It is the map. Each room below loads itself, through its own `paths` frontmatter, the first time a file in its area is read, so a room costs nothing until its area is opened. Up front a session pays only for this page and the standing rules beside it. The method and the diagrams are in `docs/process/ai_practices.md`.

| Room | Loads for | Holds |
| --- | --- | --- |
| `room-api.md` | `src/users`, `src/auth`, `src/health` | Roles, ownership, tokens, enumeration, probes |
| `room-data.md` | `prisma/`, `src/prisma`, `src/generated` | Omit default, migrations, config location, generated client |
| `room-platform.md` | `src/main.ts`, `src/app.module.ts`, `src/config`, `src/common/logger` | Env schema, guard order, proxy, CORS, Swagger, CommonJS and ESM |
| `room-common.md` | `src/common` | The error contract, global guard, pipes, rate limit |
| `room-tests.md` | `*.spec.ts`, `src/test`, `vitest.config.mts` | Launcher, HTTP tests, integration database |
| `room-tooling.md` | `package.json`, tsconfig, CI, hooks, scripts | Build layout, upgrades, Windows, the kit itself |
| `room-docs.md` | `docs/`, `README.md`, `CHANGELOG.md`, rules | Claims, Mermaid labels, lessons |

## Where a task starts

Open these first and follow the code from there. Do not survey the tree.

| Task | Files |
| --- | --- |
| New or changed endpoint | `src/<module>/*.controller.ts`, `*.schemas.ts`, then the skill `/add-endpoint` |
| Authentication or tokens | `src/auth/auth.service.ts`, `refresh-token.service.ts`, `src/common/guards` |
| A password or user rule | `src/users/users.schemas.ts`, `password.service.ts`, `users.service.ts` |
| Error code or message | `src/common/errors/error-codes.ts`, `all-exceptions.filter.ts` |
| Environment variable | `src/config/env.validation.ts`, `.env.example`, `docs/getting-started/setup.md` |
| Schema or query | `prisma/schema.prisma`, `src/<module>/*.service.ts`, then a migration |
| Dependency or config change | `package.json`, `docs/process/lessons_learned.md` (Dependencies), `/adr` if it is a decision |
| A bug | A failing test first (`verification.md`), then `docs/process/lessons_learned.md` if it teaches something |
| Docs or a diagram | `docs/`, `room-docs.md`, then `npm run check:docs` |

A user-visible change also gets a line under `Unreleased` in `CHANGELOG.md` and, if it is a feature, a line in the `README.md` features list (`versioning.md`).

## Say which rooms you enter

The user always knows which rooms a task is in. Say it in chat, every task:

- **At the start**, one line naming the rooms the task will enter, picked from the table above: `Rooms: api, data`. A task that touches no room's area says `Rooms: none`.
- **When a read opens a room** that line did not name (its text arrives after the read), say so before the next step: `Entering room: tests`.
- **In the final reply**, name the rooms actually entered, so a room that was planned but never opened, or one opened by surprise, shows.

## Reading files

Read source with the Read tool. A room loads only on a Read: `cat`, `sed` or `grep` through the shell show the file and open nothing, so the room's traps stay unseen. Never read a lockfile whole, or `src/generated`.

## Shared by every room

- Layers: controllers call services, services call Prisma (`src/prisma/client.ts`). `src/common` and `src/config` know nothing about features.
- Every route requires a token unless it says `@Public()`. Every failing response is `{ error: { code, message, details? } }`.
- Checks: `npm run verify`. The decisions behind the shape of the code: `docs/decisions/`.

## Keeping it true

When a fix, a trap or an invariant is learned, add one line to the room it belongs to, in the same change (the `/lesson` skill does this and adds the row in `docs/process/lessons_learned.md`). A line that turns out wrong is deleted, not left. A room holds what reading the code would not tell quickly; anything the code or a doc already says plainly stays out.

Nothing checks the rooms against the code, so a change that renames or deletes a file or identifier greps `.claude/rules` for it and fixes the room in the same change. A new folder opens no room until its path joins a room's `paths`. Keep `paths` narrow: a room that matches everything is a standing rule in disguise and costs every session.
