# 0004. Argon2id from Node's built-in crypto

Date: 2026-12-01
Status: accepted

## Context

Passwords were hashed with bcryptjs (pure JavaScript, cost 10, silently truncating input after 72 bytes). OWASP recommends Argon2id. Node 24.7 added `crypto.argon2`.

## Decision

`PasswordService` hashes with Argon2id through `crypto.argon2` (no package): 19 MiB of memory, 2 passes, 1 lane, the OWASP minimum, stored as a PHC string that carries its own parameters. Hashing a password takes about 20 ms on the development machine.

Existing bcrypt hashes still verify. After a successful login, `needsRehash` (bcrypt, or weaker Argon2id parameters) triggers a new hash; failing to save it never blocks the login. `bcryptjs` stays only for verifying legacy hashes and is removed when none remain.

## Consequences

- Needs Node 24.7 or later (`engines`, `.nvmrc`).
- No 72-byte limit, so the password schema caps length at 256 characters instead (ADR 0006).
- Raising the parameters later upgrades users gradually, one login at a time.
- A pepper (a secret outside the database) is not used: losing it would lock everyone out. Revisit with a rotation plan.
