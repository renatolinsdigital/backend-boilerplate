# 0011. Integration test files run one at a time

Date: 2026-12-02
Status: accepted

## Context

[ADR 0009](0009-integration-tests-in-ci.md) added integration tests on a real PostgreSQL and said their first CI run would be their first real check. It was: 219 of 220 tests passed, and one failed with a `500` from a foreign-key violation on `RefreshToken`.

The two integration files share one database, every test truncates it, and Vitest runs files in parallel. One file's `TRUNCATE` deleted the user another file was in the middle of logging in. The same code then failed a **different** test with a different symptom on each run: a `500` (foreign key), a `401`, a `404`, and five failures in one run against one in another. A deterministic bug fails the same way every time; that spread is the mark of a race.

## Decision

`vitest.config.mts` has two projects:

- `unit`: every `*.spec.ts` except the integration files. Files run in parallel.
- `integration`: `*.integration.spec.ts`, with `fileParallelism: false`, so the files run one after another.

`src/test/vitest-config.spec.ts` fails if the integration project loses that setting or the unit project stops excluding the integration files.

## Evidence

Two throwaway integration specs that each sleep 1.5 s and log their start and end times. With the new config they overlapped by 0 ms. With parallelism forced on, the same files overlapped by 1,492 ms, so the probe can see the problem.

## Consequences

- Integration files cost their own run time added together instead of the longest one. There are two files, so it is a few seconds.
- A new integration file must still clean up after itself (`resetDatabase`) and must not assume rows from another file.
- Separate databases or schemas per file would allow parallelism, at the price of migrating each one. Not needed yet.

## Not verified

Whether CI is green after this change: PostgreSQL does not run on the machine that made it. The first CI run of the fix is the check.
