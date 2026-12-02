# 0001. Opaque, rotating refresh tokens, hashed at rest

Date: 2026-12-01
Status: accepted

## Context

Access tokens are stateless JWTs, so they cannot be revoked and a 7-day lifetime meant a stolen or outdated token (a deleted user, a changed role) stayed valid for a week.

## Decision

- Access tokens live 15 minutes (`JWT_EXPIRES_IN`).
- A refresh token is 48 random bytes, not a JWT. Only its SHA-256 hash is stored (`RefreshToken` table). A fast hash is enough because the value has high entropy.
- Every use rotates it: the old one is revoked with an atomic compare-and-set and a new pair is issued. The user and role are re-read from the database at that moment.
- Presenting an already used token is treated as theft: every session of that user is revoked.

## Consequences

- A leaked database does not leak usable tokens, and a role change or deletion takes effect within 15 minutes.
- Two requests racing with the same token look like a replay and end all sessions, so clients must refresh from one place.
- Revoked rows are kept until the user's next login prunes the expired ones. A scheduled cleanup job is not needed yet.
- An access token still cannot be revoked before it expires; keep the lifetime short.

## Not verified

The refresh queries (compare-and-set, cascade delete) run only in the integration tests (`app.integration.spec.ts`), which need PostgreSQL. See ADR 0009.
