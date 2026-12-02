# Authentication, Authorization and Passwords

Who a caller is, what they may do, and how passwords are stored. The protections around the API are in [Hardening](hardening.md); the list to review a change against is the [Checklist](checklist.md).

## Authentication

**Access token (JWT)** - short-lived (15 minutes by default, `JWT_EXPIRES_IN`), stateless.

```json
{
  "sub": 1,
  "email": "user@example.com",
  "role": "GUEST",
  "iat": 1234567890,
  "exp": 1234567890
}
```

**Refresh token** - opaque random value (not a JWT), valid for `REFRESH_TOKEN_EXPIRES_DAYS` (30 by default). Only its SHA-256 hash is stored in the `RefreshToken` table, so a database leak does not expose usable tokens.

**Flow:**

1. `POST /auth/login` with credentials returns `access_token`, `refresh_token`, `expires_in` (seconds) and the user.
2. Send the access token as `Authorization: Bearer <token>` (other schemes and bare tokens are rejected).
3. When it expires (401), call `POST /auth/refresh` with the refresh token. You get a **new pair**; the refresh token you sent is now invalid (single use / rotation). The user and role are re-read from the database, so role changes apply and deleted users cannot renew.
4. `POST /auth/logout` revokes one refresh token; `POST /auth/logout-all` (needs an access token) revokes every session of the user.

**Reuse detection:** presenting a refresh token that was already used means it leaked or was replayed, so **all sessions of that user are revoked** and they must log in again. The same happens if two requests race to use one token, so clients should refresh from a single place (not from several tabs at once).

**Every route requires a token by default.** `AuthGuard` is global; routes opt out with `@Public()` (register, login, refresh, logout, health check). A forgotten decorator can therefore only make a route _more_ protected, never exposed. The verified payload is available in handlers through `@CurrentUser()`.

**Known limitation:** an access token cannot be revoked before it expires (it is stateless). After `logout`, a stolen access token still works for up to `JWT_EXPIRES_IN`; keep that short.

## Authorization

- **Registration always creates a `GUEST`.** `role` is not accepted by `POST /users/register`; unknown fields are stripped by the Zod schema.
- **Deleting a user** (`DELETE /users/:id`) is allowed for admins, or for a user deleting their own account.
- **Creating the first admin** is done directly in the database. Log in again afterwards (the role is embedded in the access token and re-read on refresh):

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@example.com';
```

For a reusable `@Roles()` decorator and guard, see [Extending](../development/extending.md).

## Password Security

**Hashing:** Argon2id from Node's built-in crypto (no package), at the OWASP minimum of 19 MiB of memory and 2 passes, with a unique salt per password ([ADR 0004](../decisions/0004-argon2id.md)). The stored value carries its own parameters, so they can be raised later.

**Password policy** (NIST SP 800-63B-4, [ADR 0006](../decisions/0006-password-policy.md)):

- 15 to 256 characters. Length is what matters: a passphrase works.
- No composition rules (no forced upper case, digit or symbol).
- Not on a small weak list (`passwordpassword`, one repeated character, a short block repeated) and not containing the email name.
- Login has no policy, because accounts created under the old rules keep their password.

**Process:**

- Registration: the password is hashed before storing; plain text is never saved.
- Login: the password is verified against the stored hash. An unknown email is verified against a dummy hash, so response time does not reveal whether an account exists.
- Hashes made by the old bcrypt implementation still verify, and are upgraded to Argon2id on the next successful login (an upgrade that fails never blocks the login).
- Password hashes are omitted from every Prisma query by default (`omit` option in `PrismaService`); only the login flow opts in.
