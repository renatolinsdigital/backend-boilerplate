import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Public } from '../decorators';
import { ApiException } from '../errors';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  const payload = { sub: 1, email: 'a@b.com', role: 'GUEST' };
  const jwtService = { verifyAsync: vi.fn() };
  const guard = new AuthGuard(jwtService as unknown as JwtService, new Reflector());

  class PrivateController {
    handler() {}
  }

  @Public()
  class PublicController {
    handler() {}
  }

  class MixedController {
    @Public()
    publicHandler() {}

    privateHandler() {}
  }

  const contextFor = (
    authorization?: string,
    target: { class: new () => unknown; handler: string } = {
      class: PrivateController,
      handler: 'handler',
    },
  ) => {
    const request: Record<string, unknown> = { headers: { authorization } };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getClass: () => target.class,
      getHandler: () => (target.class.prototype as Record<string, () => void>)[target.handler],
    } as unknown as ExecutionContext;
    return { context, request };
  };

  afterEach(() => vi.resetAllMocks());

  it('attaches the verified payload to the request', async () => {
    jwtService.verifyAsync.mockResolvedValue(payload);
    const { context, request } = contextFor('Bearer valid.token');

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid.token');
    expect(request.user).toEqual(payload);
  });

  it('accepts the scheme case-insensitively', async () => {
    jwtService.verifyAsync.mockResolvedValue(payload);

    await expect(guard.canActivate(contextFor('bearer valid.token').context)).resolves.toBe(true);
  });

  it.each([
    ['no header', undefined],
    ['empty header', ''],
    ['scheme without token', 'Bearer'],
    ['raw token without scheme', 'valid.token'],
    ['another scheme', 'Basic dXNlcjpwYXNz'],
  ])('rejects %s', async (_label, header) => {
    await expect(guard.canActivate(contextFor(header).context)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired token with a generic message', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));

    const attempt = guard.canActivate(contextFor('Bearer expired.token').context);

    await expect(attempt).rejects.toThrow(ApiException);
    await expect(attempt).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
    await expect(attempt).rejects.toThrow('Invalid or expired token');
  });

  describe('@Public()', () => {
    it('lets a public controller through without a token', async () => {
      const { context } = contextFor(undefined, { class: PublicController, handler: 'handler' });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(jwtService.verifyAsync).not.toHaveBeenCalled();
    });

    it('lets a public handler through without a token', async () => {
      const { context } = contextFor(undefined, {
        class: MixedController,
        handler: 'publicHandler',
      });

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('still protects the other handlers of the same controller', async () => {
      const { context } = contextFor(undefined, {
        class: MixedController,
        handler: 'privateHandler',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ApiException);
    });
  });
});
