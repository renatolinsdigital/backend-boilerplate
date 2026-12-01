---
description: Adds one endpoint to this API following the repository's conventions (validation, default-deny auth, generic errors, tests, docs). Use when the user asks for a new or changed route.
argument-hint: '<METHOD /path: what it does>'
---

# Add an endpoint

1. **Say the rooms line** (`Rooms: api, common`, plus `data` if it touches Prisma).
2. **Confirm the contract** with the user when it is not obvious: path, who may call it (anonymous, any user, owner, admin), the request and response shape. A new route is not a breaking change; changing an existing one is (`.claude/rules/versioning.md`): ask.
3. **Validate**: a Zod schema in the module's `*.schemas.ts` and `ZodValidationPipe` on the body, params and query. Use `.meta({ example })` on fields. Do not accept `role`, ids or flags from the client.
4. **Protect**: the route needs a token by default. Add `@Public()` only if it must be anonymous, and `@AuthRateLimit()` if it handles credentials or tokens.
5. **Authorize**: a valid token is not permission. Check role or ownership in the controller or service, and throw `ApiException(HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN, ...)`.
6. **Implement thinly**: the controller validates and calls a service; the service talks to Prisma (`orderBy` with `skip`/`take`, `select` or the `omit` default, Prisma errors translated). Errors are `ApiException` with an `ErrorCode`; add a new code only when a client needs to branch on it (append-only).
7. **Document**: `@ZodApiBody(schema)`, `@ApiResponse` for 200/400/401/403/404, `@ApiBearerAuth('JWT-auth')` when protected.
8. **Test first, over HTTP** with the same global guards as `AppModule`: the happy path, 400, 401, 403 for the wrong user, and 404. If it touches the database, add or extend a `*.integration.spec.ts` case.
9. **Close the loop**: a line under `Unreleased` in `CHANGELOG.md`, the README features list if it is a feature, and a line in the room for any trap you hit (`/lesson`).
10. **Verify**: `npm run verify`, and say what ran and what did not (integration tests need `TEST_DATABASE_URL`).
