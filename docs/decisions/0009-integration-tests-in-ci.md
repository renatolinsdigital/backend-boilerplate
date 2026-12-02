# 0009. Integration tests on a real PostgreSQL in CI

Date: 2026-12-01
Status: accepted

## Context

Every database interaction was tested against a mocked Prisma, which says nothing about SQL: the refresh-token compare-and-set, the unique and not-found error mapping, the cascade delete and the `omit` default had never run against PostgreSQL. This machine has no Docker, and the first attempt to start a throwaway local database was refused by the permission system.

## Decision

- `*.integration.spec.ts` files run against `TEST_DATABASE_URL` and are skipped when it is unset (`describeWithDatabase`).
- CI starts a `postgres:18-alpine` service, applies the migrations to it (`npm run test:db:migrate`) and sets `TEST_DATABASE_URL`.
- The tests delete every row, so the database name must contain "test"; the helper and the migration script refuse anything else.
- `compose.yaml` gives developers the same locally (`npm run db:up` creates `boilerplate_test`).
- Testcontainers was not chosen: it adds a dependency and needs Docker locally.

## Consequences

- The first time these tests run is in CI, not on the machine that wrote them.
- The Compose file is untested on this machine (no Docker).

## Not verified

The integration specs were written without running them. Treat their first CI run as the first real check.
