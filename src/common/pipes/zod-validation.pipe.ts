import { BadRequestException, Logger, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

/**
 * Validates and transforms a request body, param or query with a Zod schema.
 *
 * The client only gets a generic message (so validation rules aren't disclosed);
 * the detailed issues are logged at debug level for developers.
 *
 * @example @Body(new ZodValidationPipe(loginSchema)) body: LoginDto
 */
export class ZodValidationPipe<TSchema extends z.ZodType> implements PipeTransform<
  unknown,
  z.output<TSchema>
> {
  private readonly logger = new Logger(ZodValidationPipe.name);

  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      this.logger.debug(`Validation failed: ${JSON.stringify(result.error.issues)}`);
      throw new BadRequestException('Invalid request format. Please check your input');
    }

    return result.data;
  }
}
