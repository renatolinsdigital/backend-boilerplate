# Verification

Loaded every session. A change is checked with the tools below, and the reply says which ones ran and what they said. What was not run is said too.

## Every change

```bash
npm run verify
```

That is lint, format check, type check, unit tests, tool tests, docs check, dash check and the build. The pre-commit hook runs the fast part, so a change that fails it cannot be committed. Never bypass it with `--no-verify`.

After a change to dependencies, `package.json`, TypeScript or build config, prove it from a clean install (the full check in `docs/process/lessons_learned.md`).

## Every bug fix gets a regression test

1. Write the test first, beside the code. Run it and see it fail for the reason the bug report gives, not for a typo.
2. Fix the code, see the test pass, then run the whole suite.
3. Name it after the behavior that broke, as a sentence: `it('keeps a refresh token single use')`, never `it('fixes the bug')`.
4. The reply names the test, says it failed before the fix and passes now.

A test edited only to make it pass again needs a reason in the reply.

## Security rules need a test that fails when they break

401, 403 (the wrong user), 400, 429, the generic 500 that hides internals, a client-sent `role` being ignored. A rule that only lives in a doc is a wish (`docs/process/lessons_learned.md`).

## The database

Mocked Prisma proves nothing about SQL. A change to the schema or to a query is also checked against a real PostgreSQL: `*.integration.spec.ts` runs when `TEST_DATABASE_URL` is set (CI always sets it; locally `npm run db:up`, then `docs/development/testing.md`). If you could not run them, say so plainly: "integration tests not run".

## Running the app

For anything observable, build it (`npm run build`) and boot `node dist/main.js` on a spare port, then call it. A green unit suite does not prove the compiled app starts: that is how a wrong `start` path went unnoticed.

## Writing tests

- Vitest, specs beside the code (`name.spec.ts`), run through `npm test` (the launcher fixes a Windows drive-letter trap; see `room-tests.md`).
- Controllers are tested over HTTP with the same global guards as `AppModule`.
- Each test builds its own data; no sleeps, no real network, fake clocks undone after each test.
