# Lessons Learned

Mistakes this project already made and fixed. Each row is a rule: if you are about to break one, stop. The last column says what catches it: a test, a hook, CI, or **you** when nothing automated does. Add a row with `/lesson` whenever a new pitfall teaches something.

## Security

| What went wrong | Rule | Caught by |
| --- | --- | --- |
| Registration accepted `role`, so anyone could become ADMIN | Never take privileged fields (role, flags, ids) from public input. Zod strips unknown keys: don't add them to the schema | `users.schemas.spec`, `users.controller.spec` |
| Any logged-in user could delete anyone | Authentication is not authorization. Check role or ownership, and test the wrong-user case | `users.controller.spec` |
| Routes were protected one by one with `@UseGuards` | Default deny: the guard is global, `@Public()` opts out | `auth.guard.spec` |
| Raw error messages (DB host, SQL) reached clients | Clients get generic messages; the real error goes to the log | `all-exceptions.filter.spec` |
| A fallback JWT secret, and a `.env.example` placeholder long enough to pass validation | No fallback secrets. Placeholders must **fail** validation | `env.validation.spec` |
| CORS `*` with credentials reflected every origin | `*` means no credentials | `cors.spec` |
| Login was faster for unknown emails | Do the same work on every path (verify against a dummy hash) | `users.service.spec` |
| bcrypt silently ignored bytes after 72, and an 8-character mixed-case policy invited `Password1!` | Argon2id (no truncation) and the NIST policy: 15+ characters, no composition rules | `password.service.spec`, `users.schemas.spec` |
| Password hashes could leak from any query | Hide secrets by default (Prisma `omit`), opt in per query | `users.integration.spec` (needs PostgreSQL) |
| A leaked refresh token would work forever | Store only hashes, rotate on every use, revoke all sessions on reuse | `refresh-token.service.spec`, `app.integration.spec` |
| Rate limit saw only the proxy's IP | `TRUST_PROXY` = the real number of proxies, never more (clients could spoof their IP) | you |
| Emails were logged | Log ids, not personal data | you |

## API behavior

| What went wrong | Rule | Caught by |
| --- | --- | --- |
| Clients had to parse messages to tell errors apart | Every failure is `{ error: { code, message } }`; codes are append-only | `all-exceptions.filter.spec` |
| An id above the int4 range gave a 500 | Validate against the column range: bad input is a 400, never a 500 | `users.schemas.spec` |
| Pagination without `orderBy` repeated and skipped rows | `skip` and `take` always come with `orderBy` | `users.service.spec` |
| One health route made an orchestrator restart a healthy API during a database outage | Liveness never touches dependencies; readiness does and answers 503 | `health.controller.spec` |
| Every handler had the same try/catch ladder | Validate with `ZodValidationPipe`, let the global filter handle errors | review |
| Swagger bodies copied by hand drifted from validation | Generate them from the schema (`@ZodApiBody`) | review |
| `process.env` read in 8 places, half of it unvalidated | Add the variable to the env schema, read it through `ConfigService` | review |

## Build and tooling

| What went wrong | Rule | Caught by |
| --- | --- | --- |
| `npm start` pointed at `dist/main.js`, the build wrote `dist/src/main.js` | Keep `rootDir: src` and `include: ["src"]` in `tsconfig.build.json` | CI (`test -f dist/main.js`) |
| Incremental build info survived `rimraf dist`, so the next build emitted nothing | No `incremental` in the build config | you: build twice |
| CRLF files committed on Windows broke `lint` | `.gitattributes` forces LF | `format:check` |
| `rm -rf` in an npm script | Scripts must work on Windows too: use `rimraf` | you |
| `free-port` killed a browser that was only connected to the port | Kill only the process that is **listening** | you |
| `clean` deleted `.env` | Scripts never delete secrets | you |
| Prisma config in `prisma/` was never found | `prisma.config.ts` lives in the project root | you |
| Fresh clone failed: the generated Prisma client is not committed | `npm install` generates it (postinstall); never commit `src/generated` | CI |
| Type errors reached `master` (the dev runner skipped type-checking) | `typecheck` runs in pre-commit and CI; the Nest CLI watch type-checks too | CI |
| ESLint paid for type information but used none; `scripts/` was ignored | Keep type-aware rules on and lint the scripts | `lint` |
| 4 of 26 tests covered dead "legacy" code | Delete dead code together with its tests | you |
| Prettier rewrote `\u2014` inside a regex into the dash itself, so the dash hook flagged its own file | Build banned characters from code points (`String.fromCharCode`), not escapes | `npm run check:dashes` |
| A pull request was merged while its CI check was red (`master` has no branch protection) | Require the `check` job before merging: branch protection or a ruleset on `master` | you |

## Dependencies

| What went wrong | Rule | Caught by |
| --- | --- | --- |
| "Jest cannot load Nest 12" was written down before anyone ran it | **Test a claim before you write it down** and record what was run. It was true: Jest 30.5.2 on Node 24.16 fails (ADR 0005) | you (`research-first`) |
| Nest 12 is ESM-only, the app is CommonJS | Check `"type"`, `engines` and peers before a major bump. `require(esm)` on Node 24 works; boot the compiled app to prove it | `npm run build` and a boot |
| Upgrading one `@nestjs/*` package failed on peer ranges | Move the whole family in one install | npm (`ERESOLVE`) |
| `prisma@latest` was a release candidate | Pin the stable line, never trust `latest` | you |
| `npm audit fix --force` proposed a downgrade | Read the advisory range, then use `overrides` to a patched version of the same major and prove it with `npm run test:cov` and a build | you |
| Dependabot proposed `@types/node` 26 while the runtime is Node 24 | Keep the `@types/node` major equal to the Node major in `.nvmrc`: a newer one types APIs this Node does not have. Dependabot ignores its majors; bump it together with `.nvmrc` | `.github/dependabot.yml` |
| TypeScript 6 stopped loading `@types/*` and forced `esModuleInterop` | List `types` in tsconfig; use default imports for `export =` modules | `typecheck` |
| A deep import (`@nestjs/swagger/dist/...`) broke on the package `exports` map | Use public APIs and types only | `typecheck` |
| A scripted edit of `package.json` silently dropped a dependency | After any dependency change, run the clean-install check below | you |

## Testing

| What went wrong | Rule | Caught by |
| --- | --- | --- |
| Mocked Prisma says nothing about SQL | Database behavior is tested on a real PostgreSQL: `*.integration.spec.ts`, run by CI | CI |
| Integration tests delete every row, one wrong URL from a real database | The database name must contain "test"; helper and script refuse anything else | `database.spec.ts` |
| Service-only tests missed guard, pipe and filter bugs | Test controllers over HTTP with the same global guards as `AppModule` | `*.controller.spec` |
| Security rules were only written in docs | Every security rule needs a test that fails when it is broken | review |
| Vitest 5 on Windows loaded twice from a lowercase drive (`d:\`), and every spec died | Run tests through `npm test` (the launcher restarts it from `D:\`) | `scripts/vitest.mjs` |
| esbuild does not emit decorator metadata, so Nest injection broke in tests | SWC compiles the specs, and must emit ES modules | `npm test` (fails at once) |
| Two integration files shared one database and ran in parallel: one file's `TRUNCATE` deleted the other's rows, and a different test failed on every CI run (a `500`, a `401`, a `404`) | Files that share a database run one at a time (the `integration` Vitest project). A failure that changes between runs is a race, not one bad test (ADR 0011) | `vitest-config.spec`, CI |
| The integration specs were written without being run, and their first CI run found the bug above | Read the first CI run of any test you could not run locally before merging | you |

## Docs and the AI kit

| What went wrong | Rule | Caught by |
| --- | --- | --- |
| Docs promised things the code didn't do ("non-guessable IDs", "XSS sanitization") | Document only what exists, in the same change as the code | you |
| A doc listed rules as "enforced by the check" that the check did not enforce | Say what is enforced, and say "not checked" for the rest | you |
| Rules only ask, and an assistant forgets | Put the important ones in a hook with a test: installs ask, secrets stay unread, no dashes | `npm run test:tools` |
| The label check passes, yet a diagram can still look wrong | Render it once and look at the image | you |
| Moving `doc/` to `docs/` left stale references that no search for `doc/` finds: a room's `paths` glob, the Mermaid checker's default folder, `clean.js`'s protected list | When a folder moves, grep every form of the old name (code spans, globs, quoted strings, scripts, templates) and run a link check. A stale room glob silently stops that room from loading | you (a one-off link check) |
| Hooks added to `settings.json` do nothing until the next session | Expect them to apply from the next session | you |

## The full check

Before you push:

```bash
npm run verify
```

That is lint, format check, type check, unit tests, tool tests (hooks and Mermaid checker), docs check, dash check and the build. After touching dependencies, `package.json`, or any config, prove it from scratch (this is what CI does; works in bash, cmd and PowerShell 7):

```bash
npx rimraf node_modules dist src/generated && npm ci && npm run verify && npm audit
```
