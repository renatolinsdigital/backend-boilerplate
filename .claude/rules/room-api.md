---
paths:
  - 'src/users/**'
  - 'src/auth/**'
  - 'src/health/**'
---

# Room: api modules

Depth: `docs/architecture/overview.md` (flows), `docs/security/`, ADRs 0001, 0002, 0004, 0006.

- The registration schema has no `role`, and Zod strips unknown keys, so a client-sent `role` is dropped. Adding `role` to it lets anyone self-register as ADMIN. Roles are set in the database or by trusted code (`UsersService.create({ role })`).
- A valid token is not permission. `DELETE /users/:id` checks admin-or-self in the controller. Any new route that touches a resource needs its own role or ownership check and a test for the wrong user (expect 403).
- Every route needs a token unless it says `@Public()`. Login, register and refresh also carry `@AuthRateLimit()`: 10 per minute per IP.
- Unknown email and wrong password both give `INVALID_CREDENTIALS`, and `UsersService.validateUser` still verifies against a dummy hash for an unknown email. An early `return` before that verify makes response time reveal which emails exist.
- Never reuse the registration password rules for login. Login accepts any password up to 256 characters, because old accounts keep the weaker password they signed up with.
- Refresh tokens are single use. `RefreshTokenService.consume` revokes with a compare-and-set (`updateMany` where `revokedAt` is null) and a replay revokes every session of that user. Two tabs refreshing at once look like a replay and log the user out: clients refresh from one place.
- The role lives in the access token and is read from the database only at login and refresh. A promoted user logs in again to see it.
- Password hashes carry their parameters. A bcrypt hash still verifies and is upgraded on the next successful login (`needsRehash`); that upgrade must never block the login.
- Log user ids, not emails.
- `/health` must not touch the database (it is the liveness probe); `/ready` must. Both are `@Public()` and `@SkipThrottle()`, or an orchestrator probing every few seconds gets rate limited.
