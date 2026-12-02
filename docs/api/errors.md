# API Errors

Every failing response has the same body. Clients branch on `error.code`, never on the message.

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Invalid request format. Please check your input",
    "details": [{ "path": "email" }]
  }
}
```

- `code`: stable, upper snake case. Codes are append-only: renaming or reusing one is a breaking change.
- `message`: for people, deliberately generic. It never says which rule failed or whether an account exists.
- `details`: only for validation. It names the failing fields, never the rules (the rule text is logged at debug level).

## How an exception becomes a response

```mermaid
flowchart LR
  E["Exception<br/>thrown"] --> Q{"Which kind?"}
  Q -->|"ApiException"| A["Its own status<br/>and code"]
  Q -->|"ZodError"| B["400<br/>VALIDATION_FAILED"]
  Q -->|"Other HttpException"| C["Status kept,<br/>code from status"]
  Q -->|"Anything else"| D["500 INTERNAL_ERROR<br/>real error logged"]
```

## Codes

| Code | Status | Meaning |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | The body, a parameter or the query failed validation |
| `REGISTRATION_FAILED` | 400 | Registration did not complete (a duplicate email gives the same answer) |
| `UNAUTHORIZED` | 401 | No `Authorization: Bearer` token |
| `INVALID_TOKEN` | 401 | The access token is invalid or expired |
| `INVALID_CREDENTIALS` | 401 | Email or password is wrong (the same answer for an unknown email) |
| `INVALID_REFRESH_TOKEN` | 401 | The refresh token is unknown, expired or already used |
| `FORBIDDEN` | 403 | A valid token, but not allowed to touch this resource |
| `NOT_FOUND` | 404 | The resource does not exist (or is not visible to the caller) |
| `RATE_LIMITED` | 429 | Too many requests; wait for `Retry-After` |
| `INTERNAL_ERROR` | 5xx | A bug or an outage. The message is generic; the log has the details |

An `HttpException` that carries no code of its own gets one from its status: `BAD_REQUEST` (400), `CONFLICT` (409), `HTTP_ERROR` for the rest.

## Adding a code

1. Add it to `ErrorCode` in `src/common/errors/error-codes.ts` and to the table above.
2. Throw it with `new ApiException(HttpStatus.X, ErrorCode.Y, 'Generic message')`.
3. Test the status and the code over HTTP.
4. Add a `CHANGELOG.md` line: clients that branch on codes will want to know.

Why this shape: [ADR 0007](../decisions/0007-error-contract.md).
