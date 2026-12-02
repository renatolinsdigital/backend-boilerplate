import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiBodyOptions } from '@nestjs/swagger';
import { z } from 'zod';

// The OpenAPI schema type that ApiBody accepts (not exported by @nestjs/swagger)
type ApiBodySchema = Extract<ApiBodyOptions, { schema: unknown }>['schema'];

/**
 * Documents a request body in Swagger straight from its Zod schema, so the docs
 * can't drift from the validation rules.
 *
 * @example @ZodApiBody(loginSchema)
 */
export function ZodApiBody(schema: z.ZodType) {
  const jsonSchema = z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0' });
  return applyDecorators(ApiBody({ schema: jsonSchema as ApiBodySchema }));
}
