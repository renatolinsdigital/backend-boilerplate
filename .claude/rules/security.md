# Security

Loaded every session. The short list. The depth is in `docs/security/`; each mistake behind a line is in `docs/process/lessons_learned.md#security`.

## Data

- A user is `id`, `email`, `name`, `password` (a hash) and `role`. Any other personal field needs the user's yes, a purpose and a legal basis.
- Passwords are hashed with Argon2id (`PasswordService`), never encrypted, never logged. Random tokens (refresh tokens) are stored only as SHA-256 hashes.
- Password policy is NIST SP 800-63B-4: 15 to 256 characters, no composition rules, a weak list, not containing the email name.
- Personal data stays out of logs and error messages: log ids, not emails.

## Code

- Validate every input at the boundary with a Zod schema through `ZodValidationPipe`. Unknown keys are stripped, which is what stops mass assignment.
- **Never take privileged fields from the client**: `role`, ids, flags. Registration has no `role`; roles are set in the database or by trusted code.
- **Authentication is not authorization.** A valid token reaches the route; the route still checks role or ownership. Test the wrong-user case.
- **Default deny.** `AuthGuard` is global: a route needs a token unless it says `@Public()`. Credential routes also get `@AuthRateLimit()`.
- SQL only through Prisma. Errors reach the client in one shape with a code and a generic message; the real error goes to the log. Never forward `error.message` of an unexpected error.
- Do the same work on every login path, so timing does not reveal which emails exist.

## Secrets

- Secrets come from environment variables through the validated config (`src/config`), never from a fallback value in code. A placeholder in `.env.example` must fail validation.
- Real `.env` files are never committed, read or printed: `protect-secrets.mjs` denies it.

## Dependencies

- A new dependency needs a yes (`ask-first.md`). Lockfiles are committed and CI installs with `npm ci`.
- `npm audit` is read, not muted. Fix a finding, or explain why not, before a release. An `overrides` entry must name the advisory it covers.

Before a release, and after touching authentication, tokens, passwords or personal data, run the `security-reviewer` agent on the change.
