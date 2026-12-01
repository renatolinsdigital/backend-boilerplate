import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { STATUS_CODES } from 'http';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';

interface NormalizedError {
  status: number;
  message: string | string[];
  error: string;
}

const INVALID_REQUEST_MESSAGE = 'Invalid request format. Please check your input';
const INTERNAL_ERROR_MESSAGE = 'Internal server error';

/**
 * Single global filter that produces the API's error shape:
 * { statusCode, message, error, timestamp, path, method }
 *
 * - HttpException: status and message are passed through (they are written by us on purpose).
 * - ZodError: generic 400, rules are not disclosed.
 * - Anything else (Prisma, driver, programming errors): generic 500. The real error is only
 *   logged, never sent to the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, message, error } = this.normalize(exception);
    this.log(exception, { status, message, error }, request);

    response.status(status).json({
      statusCode: status,
      message,
      error,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
    });
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const details = typeof body === 'object' ? (body as Record<string, unknown>) : {};

      return {
        status,
        message:
          typeof body === 'string'
            ? body
            : ((details.message as string | string[] | undefined) ?? exception.message),
        error: (details.error as string | undefined) ?? STATUS_CODES[status] ?? 'Error',
      };
    }

    if (exception instanceof ZodError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: INVALID_REQUEST_MESSAGE,
        error: STATUS_CODES[HttpStatus.BAD_REQUEST] as string,
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: INTERNAL_ERROR_MESSAGE,
      error: STATUS_CODES[HttpStatus.INTERNAL_SERVER_ERROR] as string,
    };
  }

  private log(exception: unknown, { status, message, error }: NormalizedError, request: Request) {
    const route = `${request.method} ${request.url}`;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const description = exception instanceof Error ? exception.message : String(exception);
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(`${status} ${route}: ${description}`, stack);
      return;
    }

    this.logger.warn(`${status} ${error}: ${String(message)} - ${route}`);
  }
}
