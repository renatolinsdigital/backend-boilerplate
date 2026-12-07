# 0012. TypeScript strictness beyond `strict`

Date: 2026-12-07
Status: accepted

## Context

`strict` was on, with `strictPropertyInitialization` switched off. A public list of ten TypeScript rules ([Petar Ivanov on LinkedIn](https://www.linkedin.com/posts/petarivanovv9_if-you-want-to-write-senior-level-typescript-share-7535698270958882817-sbSL/)) prompted a check of each one against this code.

## Decision

| Rule on the list | Here |
| --- | --- |
| 1. Go past `strict` | **Adopted:** `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and the `strictPropertyInitialization` opt-out is gone |
| 2. Only erasable syntax | **Rejected:** Nest injection uses decorators and this code uses parameter properties. `tsc` compiles the app, so Node never strips its types |
| 3. States as unions | Design advice, not a setting. Review |
| 4. Branded ids | Not now: no function takes two different kinds of id |
| 5. `unknown` at the edge | Zod already parses requests and the environment. The `no-unsafe-*` lint rules now stop an `any` from spreading |
| 6. Every unchecked claim needs a reason | Lint rejects `any` and `!` (`ts-ignore` was already rejected). An `as` cast is checked by **you** |
| 7. Failures in the return type | `Result` **rejected**: services throw `ApiException` ([ADR 0007](0007-error-contract.md)). Switches over a union must be exhaustive (`switch-exhaustiveness-check`) |
| 8. A generic links two places | `no-unnecessary-type-parameters` checks declarations. A call such as `verifyAsync<JwtPayload>` is still an unchecked claim |
| 9. Annotate exported signatures | Not adopted: 26 functions would need a return type, many of them copying what a Prisma query already infers |
| 10. Test published types, lint with types | No type tests: this app publishes no types. Type-aware lint already ran in CI |

Spec files are exempt from `no-explicit-any` and `no-unsafe-*`: mocks and supertest bodies are `any`.

## Evidence

- Each flag alone on TypeScript 6.0.3: `noUncheckedIndexedAccess` gave 6 errors (2 outside specs), `exactOptionalPropertyTypes` 5 (all outside specs), `erasableSyntaxOnly` 16 (all parameter properties).
- Node 24.16 running a `.ts` file: a decorator is a `SyntaxError`, a parameter property is `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`.
- A throwaway file that broke the two flags and each added or raised lint rule: every one reported an error.

## Consequences

- Reading an array or record by index gives `T | undefined`. Handle it, `!` is rejected.
- An optional property no longer accepts `undefined` unless it says so. Our own types declare `?: T | undefined` where unset is a real value. For library types (Prisma, `jsonwebtoken`) leave the key out or send `null`.
- A value typed `any` by a library needs a type at the point it enters (`app.get<LoggerService>(...)`).

## Not verified

The integration tests with these changes: PostgreSQL does not run on the machine that made them. `UsersService.create` now sends `name: null` where it sent `undefined`, and leaves `role` out. CI is the check.
