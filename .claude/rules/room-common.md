---
paths:
  - 'src/common/**'
---

# Room: common

Depth: `docs/api/errors.md`, ADRs 0002 and 0007.

- Every failing response is `{ error: { code, message, details? } }`, produced only by `AllExceptionsFilter`. Throw `ApiException(status, ErrorCode.X, message)`; do not throw Nest's built-in exceptions for an error a client may branch on.
- `ErrorCode` values are append-only. Clients branch on the code, so renaming or reusing one is a breaking change.
- An unexpected error becomes a generic 500 with `INTERNAL_ERROR`, and the real error is only logged. Forwarding `error.message` once leaked database host names.
- Validation `details` name the failing field (`path`), never the rule. The rule text is logged at debug level only.
- `ZodValidationPipe` is how bodies, params and queries are validated. Unknown keys are stripped; that is the mass-assignment protection, so do not switch a schema to passthrough.
- `AuthGuard` is global and accepts only `Authorization: Bearer <token>`. `@Public()` is the only way out, and it is read from the handler first and then the class.
- `src/common` must not import from `users` or `auth`. Shared code depends on nothing above it; a feature that needs a shared type gets it from here.
- `@ZodApiBody(schema)` builds the Swagger body from the Zod schema, so docs cannot drift from validation. Add `.meta({ example })` to a field to improve them.
- Swagger and other packages publish an `exports` map: do not deep-import `dist/...`, derive the type from the public API instead.
