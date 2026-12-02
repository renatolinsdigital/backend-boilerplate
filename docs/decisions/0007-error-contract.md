# 0007. One error shape with stable codes

Date: 2026-12-01
Status: accepted

## Context

Errors were `{ statusCode, message, error, timestamp, path, method }`. Clients had to parse the human message to tell a bad password from an expired token.

## Decision

Every failing response is `{ error: { code, message, details? } }`, made only by `AllExceptionsFilter`. `code` is a stable, upper snake case value from `ErrorCode`; `ApiException` carries it. See `docs/api/errors.md`.

`details` names the failing fields (`[{ "path": "email" }]`) and never the rule, because the project chose generic messages so validation rules are not disclosed. The rule text is logged at debug level. This is narrower than a design that returns a message per field.

Unexpected errors are a generic 500 with `INTERNAL_ERROR`; the real error is only logged.

## Consequences

- Breaking change for clients: the body moved and `statusCode`, `timestamp`, `path` and `method` are gone (the HTTP status line and the logs still carry them).
- Codes are append-only: renaming or reusing one is a breaking change.
