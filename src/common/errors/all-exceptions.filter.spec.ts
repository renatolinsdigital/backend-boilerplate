import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { ApiException } from './api.exception';
import { ErrorCode } from './error-codes';
import { UserNotFoundException } from './user-not-found.exception';

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));

  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url: '/users/1', method: 'GET' }),
    }),
  } as unknown as ArgumentsHost;

  const lastBody = () => json.mock.calls.at(-1)?.[0] as { error: Record<string, unknown> };

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    json.mockClear();
    status.mockClear();
  });

  it('answers every failure with the single { error: { code, message } } shape', () => {
    filter.catch(new NotFoundException('Resource not found'), host);

    expect(Object.keys(lastBody())).toEqual(['error']);
    expect(lastBody().error).toEqual({ code: 'NOT_FOUND', message: 'Resource not found' });
  });

  describe('ApiException', () => {
    it('keeps its own status, code and message', () => {
      filter.catch(
        new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.INVALID_CREDENTIALS, 'Nope'),
        host,
      );

      expect(status).toHaveBeenCalledWith(401);
      expect(lastBody().error).toEqual({ code: 'INVALID_CREDENTIALS', message: 'Nope' });
    });

    it('includes details only when it has some', () => {
      filter.catch(
        new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, 'Bad', [
          { path: 'email' },
        ]),
        host,
      );

      expect(lastBody().error.details).toEqual([{ path: 'email' }]);
    });

    it('UserNotFoundException is a generic 404 NOT_FOUND', () => {
      filter.catch(new UserNotFoundException(), host);

      expect(status).toHaveBeenCalledWith(404);
      expect(lastBody().error).toEqual({ code: 'NOT_FOUND', message: 'Resource not found' });
    });
  });

  describe('other HttpException', () => {
    it.each([
      [new BadRequestException('x'), 400, 'BAD_REQUEST'],
      [new ForbiddenException('x'), 403, 'FORBIDDEN'],
      [new HttpException('Too many', HttpStatus.TOO_MANY_REQUESTS), 429, 'RATE_LIMITED'],
      [new HttpException('Down', HttpStatus.BAD_GATEWAY), 502, 'INTERNAL_ERROR'],
      [new HttpException('Teapot', HttpStatus.I_AM_A_TEAPOT), 418, 'HTTP_ERROR'],
    ])('derives the code from the status (%#)', (exception, expectedStatus, expectedCode) => {
      filter.catch(exception, host);

      expect(status).toHaveBeenCalledWith(expectedStatus);
      expect(lastBody().error.code).toBe(expectedCode);
    });

    it('joins a list of messages into one string', () => {
      filter.catch(new BadRequestException({ message: ['a', 'b'] }), host);

      expect(lastBody().error.message).toBe('a, b');
    });
  });

  it('maps ZodError to a generic 400 that names the failing fields, not the rules', () => {
    const { error } = z.object({ a: z.string(), b: z.number().min(5) }).safeParse({ b: 1 });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(lastBody().error).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Invalid request format. Please check your input',
      details: [{ path: 'a' }, { path: 'b' }],
    });
  });

  it('never leaks the message of unexpected errors to the client', () => {
    const secret = 'Cannot reach database server at "db.internal:5432" (user=admin)';

    filter.catch(new Error(secret), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(lastBody().error).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
    expect(JSON.stringify(lastBody())).not.toContain('db.internal');
  });

  it('still returns a generic 500 for non-Error throwables', () => {
    filter.catch('boom', host);

    expect(status).toHaveBeenCalledWith(500);
    expect(lastBody().error.code).toBe('INTERNAL_ERROR');
  });

  it('logs the real error server-side for 5xx and a warning for 4xx', () => {
    const error = vi.spyOn(Logger.prototype, 'error');
    const warn = vi.spyOn(Logger.prototype, 'warn');

    filter.catch(new Error('db exploded'), host);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('db exploded'), expect.any(String));

    filter.catch(new BadRequestException('nope'), host);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('400 BAD_REQUEST'));
  });
});
