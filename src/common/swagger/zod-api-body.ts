import { applyDecorators } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';

/**
 * Documents a request body in Swagger straight from its Zod schema, so the docs
 * can't drift from the validation rules.
 *
 * @example @ZodApiBody(loginSchema)
 */
export function ZodApiBody(schema: z.ZodType) {
  const jsonSchema = z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0' });
  return applyDecorators(ApiBody({ schema: jsonSchema as SchemaObject }));
}
