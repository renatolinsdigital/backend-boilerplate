# 0003. The `prisma-client` generator, output in `src/generated`

Date: 2026-12-01
Status: accepted

## Context

Prisma 7 makes `prisma-client` the current generator and no longer generates the client on install. The legacy `prisma-client-js` wrote into `node_modules`.

## Decision

`provider = "prisma-client"`, `moduleFormat = "cjs"`, `output = "../src/generated/prisma"`. The folder is git-ignored. `npm install` runs `prisma generate` (`postinstall`) so a fresh clone and CI work. Application code imports the client only through `src/prisma/client.ts`.

`prisma.config.ts` lives in the project root: Prisma does not discover it inside `prisma/` (checked: `migrate status` reported no datasource until the config moved).

## Consequences

- The client is plain TypeScript in the repo: it is type-checked, linted away (`src/generated` is ignored) and shipped in `dist`.
- Editing or committing `src/generated` is a mistake: regenerate instead.
