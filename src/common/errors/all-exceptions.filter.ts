import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiException } from './api.exception';
import { ErrorCode, ErrorDetail, ErrorResponse } from './error-codes';

interface NormalizedError {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetail[] | undefined;
}

const INVALID_REQUEST_MESSAGE = 'Invalid request format. Please check your input';
const INTERNAL_ERROR_MESSAGE = 'Internal server error';

// Code for an HttpException that does not carry one of its own (Nest built-ins, the throttler)
const CODE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RATE_LIMITED,
};

/**
 * The single global filter. Every failing response is `{ error: { code, message, details? } }`.
 *
 * - ApiException: its own status, code and message (written by us on purpose).
 * - Other HttpException: status and message pass through, the code comes from the status.
 * - ZodError: a generic 400 that names the failing fields, not the rules.
 * - Anything else (Prisma, driver, bugs): a generic 500. The real error is only logged.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const normalized = this.normalize(exception);
    this.log(exception, normalized, request);

    const body: ErrorResponse = {
      error: {
        code: normalized.code,
        message: normalized.message,
        ...(normalized.details ? { details: normalized.details } : {}),
      },
    };

    response.status(normalized.status).json(body);
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof ApiException) {
      return {
        status: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message =
        typeof body === 'object' && body !== null && 'message' in body
          ? (body as { message: string | string[] }).message
          : exception.message;

      return {
        status,
        code: this.codeFor(status),
        message: Array.isArray(message) ? message.join(', ') : message,
      };
    }

    if (exception instanceof ZodError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: ErrorCode.VALIDATION_FAILED,
        message: INVALID_REQUEST_MESSAGE,
        details: [...new Set(exception.issues.map((issue) => issue.path.join('.')))].map(
          (path) => ({ path }),
        ),
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.INTERNAL_ERROR,
      message: INTERNAL_ERROR_MESSAGE,
    };
  }

  private codeFor(status: number): string {
    return (
      CODE_BY_STATUS[status] ??
      (status >= HttpStatus.INTERNAL_SERVER_ERROR ? ErrorCode.INTERNAL_ERROR : 'HTTP_ERROR')
    );
  }

  private log(exception: unknown, { status, code, message }: NormalizedError, request: Request) {
    const route = `${request.method} ${request.url}`;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const description = exception instanceof Error ? exception.message : String(exception);
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(`${status} ${route}: ${description}`, stack);
      return;
    }

    this.logger.warn(`${status} ${code}: ${message} - ${route}`);
  }
}
