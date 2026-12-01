import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import { AllExceptionsFilter } from './all-exceptions.filter';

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

  const lastBody = () => json.mock.calls.at(-1)?.[0] as Record<string, unknown>;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    json.mockClear();
    status.mockClear();
  });

  it('passes HttpException status and message through', () => {
    filter.catch(new NotFoundException('Resource not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(lastBody()).toMatchObject({
      statusCode: 404,
      message: 'Resource not found',
      error: 'Not Found',
      path: '/users/1',
      method: 'GET',
    });
    expect(lastBody().timestamp).toEqual(expect.any(String));
  });

  it('uses the standard status name for exceptions created with a plain string', () => {
    filter.catch(new ForbiddenException('Access denied to this resource'), host);

    expect(lastBody()).toMatchObject({ statusCode: 403, error: 'Forbidden' });
  });

  it('handles an HttpException built with a plain string and a custom status', () => {
    filter.catch(new HttpException('Teapot', HttpStatus.I_AM_A_TEAPOT), host);

    expect(lastBody()).toMatchObject({ statusCode: 418, message: 'Teapot' });
  });

  it('maps ZodError to a generic 400', () => {
    const { error } = z.object({ a: z.string() }).safeParse({});

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(lastBody()).toMatchObject({
      message: 'Invalid request format. Please check your input',
      error: 'Bad Request',
    });
  });

  it('never leaks the message of unexpected errors to the client', () => {
    const secret = 'Cannot reach database server at "db.internal:5432" (user=admin)';

    filter.catch(new Error(secret), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(lastBody()).toMatchObject({
      statusCode: 500,
      message: 'Internal server error',
      error: 'Internal Server Error',
    });
    expect(JSON.stringify(lastBody())).not.toContain('db.internal');
  });

  it('still returns a generic 500 for non-Error throwables', () => {
    filter.catch('boom', host);

    expect(status).toHaveBeenCalledWith(500);
    expect(lastBody().message).toBe('Internal server error');
  });

  it('logs the real error server-side for 5xx and a warning for 4xx', () => {
    const error = vi.spyOn(Logger.prototype, 'error');
    const warn = vi.spyOn(Logger.prototype, 'warn');

    filter.catch(new Error('db exploded'), host);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('db exploded'), expect.any(String));

    filter.catch(new BadRequestException('nope'), host);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('400'));
  });
});
