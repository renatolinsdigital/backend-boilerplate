import { HttpStatus, Logger, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { ApiException, ErrorCode } from '../errors';

/**
 * Validates and transforms a request body, param or query with a Zod schema.
 *
 * The client gets a generic message and the names of the failing fields (so validation rules
 * are not disclosed); the detailed issues are logged at debug level for developers.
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

      const paths = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'Invalid request format. Please check your input',
        paths.filter(Boolean).map((path) => ({ path })),
      );
    }

    return result.data;
  }
}
