# Zod Validation

Type-safe validation using [Zod](https://zod.dev/) for request data and environment variables.

## Schema Locations

- **Users:** `src/users/users.schemas.ts` - email, password, id, pagination, registration (plus inferred types such as `UserRegistrationDto`)
- **Auth:** `src/auth/auth.schemas.ts` - login and refresh token bodies (`LoginDto`, `RefreshTokenDto`)
- **Environment:** `src/config/env.validation.ts` - validated on startup by `ConfigModule` (see `AppModule`)

## Usage in Controllers

Attach `ZodValidationPipe` to the body, param or query. The handler receives the parsed, typed, already-transformed value, with no `try/catch` needed:

```typescript
import { ZodValidationPipe } from '../common';
import { LoginDto, loginSchema } from './auth.schemas';

@Post('login')
login(@Body(new ZodValidationPipe(loginSchema)) body: LoginDto) {
  return this.authService.login(body.email, body.password);
}

@Get(':id')
findOne(@Param('id', new ZodValidationPipe(idSchema)) id: number) {}
```

On failure the pipe throws a generic `BadRequestException` ("Invalid request format. Please check your input") so validation rules are not disclosed to clients. The detailed issues are logged at **debug** level.

## Swagger Docs

`@ZodApiBody(schema)` generates the request-body docs from the schema (via `z.toJSONSchema`), so Swagger can't drift from the validation. Use `.meta({ example, description })` on a field to enrich the docs.

## Key Features

- **Type inference:** `z.infer<typeof schema>` gives the DTO type
- **Transformations:** `.trim()`, `.toLowerCase()`, `z.coerce.number()`, `.default()`
- **Mass-assignment protection:** unknown keys are stripped (a client-sent `role` is dropped on registration)
- **Composable:** reuse base schemas (`emailSchema`, `passwordSchema`)

## Resources

- [Zod Documentation](https://zod.dev/)
- [Project Schemas](../../src/users/users.schemas.ts)
- [Validation Pipe](../../src/common/pipes/zod-validation.pipe.ts)
