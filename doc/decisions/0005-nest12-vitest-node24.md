# 0005. Nest 12, Vitest and Node 24, with a CommonJS app

Date: 2026-12-01
Status: accepted

## Context

Every `@nestjs/*` 12 package is ESM-only. An earlier note here said Jest cannot load them; that was written before anyone ran it, so it was tested.

## Decision

- **Nest 12** on **Node 24** (`.nvmrc`, `engines >= 24.7`).
- The app stays **CommonJS** (`tsc`, `module: commonjs`). It loads the ESM packages with `require(esm)`. The compiled app boots with no warnings: tested by running `node dist/main.js`.
- **Vitest 5** with `unplugin-swc` replaces Jest. esbuild does not emit decorator metadata, which Nest injection needs; SWC does. The plugin must emit ES modules, or Vitest loads twice.
- **TypeScript stays on 6.0.** TypeScript 7 is outside what `typescript-eslint` supports (below 6.1).
- Tests run through `scripts/vitest.mjs`: Vitest 5 loads two copies of itself when the shell starts in a lowercase Windows drive (`d:\...`) and every spec fails with "Cannot read properties of undefined (reading 'config')". A config cannot fix it, so the launcher restarts Vitest from `D:\...`.

## Evidence

- Jest 30.5.2 on Node 24.16 with Nest 12: every suite fails with "Must use import to load ES Module", although Jest's message mentions Node 24.9 or later. Default config, no extra flags. This was run.
- Vitest 5.1 + SWC: the whole suite passes (about 1.5 s against Jest's 7 s).

## Consequences

- Jest was removed. The first row of the dependency lessons records the test.
- Moving the app itself to ESM is a separate, optional migration: `"type": "module"` changes how every file is emitted and needs `.js` import extensions.
- Dependabot never proposes a major TypeScript bump.

## Not verified

Whether a newer Jest handles ESM-only packages without extra setup (for example with experimental flags). We did not try, because Vitest is the direction Nest's own tooling takes.
