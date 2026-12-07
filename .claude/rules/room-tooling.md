---
paths:
  - 'package.json'
  - 'tsconfig*.json'
  - 'eslint.config.js'
  - 'nest-cli.json'
  - '.github/**'
  - '.husky/**'
  - 'scripts/**'
  - 'compose.yaml'
  - 'docker/**'
  - '.claude/hooks/**'
  - '.claude/settings.json'
---

# Room: tooling

Depth: `docs/development/code_quality.md`, `docs/process/lessons_learned.md` (build, dependencies), `docs/process/ai_practices.md`.

- `npm start` runs `dist/main.js`. Keep `rootDir: src` and `include: ["src"]` in `tsconfig.build.json`, or the build writes `dist/src/main.js`. CI checks the file exists. Keep `incremental` out of the build config: build info that survives `rimraf dist` makes the next build emit nothing.
- TypeScript 6 does not load `@types/*` by itself (`types` is listed) and always enables `esModuleInterop`: use default imports for `export =` modules (`winston-daily-rotate-file`, `supertest`).
- `exactOptionalPropertyTypes` is on: `{ key: undefined }` does not fit `key?: T`. Declare `?: T | undefined` on our own types, and leave the key out for library types. `erasableSyntaxOnly` stays off: Nest needs decorators and parameter properties (ADR 0012).
- Before a major bump read the package's `"type"`, `engines` and peers, and whether `latest` is a release candidate. Prove an `overrides` entry with `npm run test:cov` and a build. Then run the clean-install check in `docs/process/lessons_learned.md`. Do not edit `package.json` with a script and trust it: one such edit dropped a dependency.
- Scripts must work on Windows: no `rm -rf` (use `rimraf`), no bash-only syntax, `.mjs` Node scripts. `free-port` kills only the process that is listening, and `clean` never deletes `.env`.
- Keep the `@types/node` major equal to the Node major in `.nvmrc` (Dependabot ignores its majors). Take a GitHub Actions major only after reading its release notes for what it changes.
- Prisma's config is `prisma.config.ts` in the root. `npm install` runs `prisma generate`, so CI needs no separate step.
- Hooks are dependency-free Node with a test beside each. Changing a hook changes its test, the wiring in `.claude/settings.json` and the table in `docs/process/ai_practices.md`.
- Hooks apply from the next session after a change to `.claude/settings.json`. A hook that blocks too much (`guard-installs`) is fixed in the hook, not bypassed.
- CI starts a PostgreSQL service and sets `TEST_DATABASE_URL` so the integration tests run there; Dependabot groups the Nest and Prisma packages. Never use `--no-verify`.
- `.gitattributes` forces LF. CRLF files break `format:check` on Windows checkouts.
