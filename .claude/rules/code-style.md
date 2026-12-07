# Code Style

Loaded every session. The conventions in short; what each module expects is in its room.

- Prefer editing existing files over creating new ones. No speculative abstractions.
- No comments unless the why is not obvious: a hidden constraint, a workaround, a surprising invariant. Never a comment that repeats the code.
- Names say what a thing is: `refreshTokenService`, `isPublic`, not `svc`, `flag`.
- TypeScript `strict` and past it (ADR 0012). Lint rejects `any` and `!`: narrow `unknown` instead. An `as` cast or a lint disable carries a comment saying why. `catch (error)` is `unknown`.
- Prettier formats, ESLint runs clean. Never introduce a second style.
- Each feature is a Nest module folder: controller, service, schemas, specs. A module reaches another only through the service it exports.
- Layers go down only: controllers call services, services call Prisma. `src/common` and `src/config` know nothing about features (`users`, `auth`).
- Controllers stay thin: validate with a pipe, call a service, return. No `try/catch` just to rethrow; throw `ApiException` with an `ErrorCode`, and let the global filter format it.
- Environment variables are added to `src/config/env.validation.ts` and read through `ConfigService`, not `process.env`.
- Import the generated Prisma client only through `src/prisma/client.ts`. Never edit or commit `src/generated`.
- No source file passes 400 lines: split by responsibility.
- Line endings are LF everywhere (`.gitattributes`, `.editorconfig`, Prettier).
- Delete dead code together with its tests. Nothing is kept "just in case".
