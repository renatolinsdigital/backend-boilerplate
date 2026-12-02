import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiException, ErrorCode } from '../errors';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(
    z.object({ age: z.coerce.number().int().min(18).max(120), name: z.string().trim() }),
  );

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('returns the parsed and transformed value', () => {
    expect(pipe.transform({ age: '30', name: '  Ann ', extra: true })).toEqual({
      age: 30,
      name: 'Ann',
    });
  });

  it('throws VALIDATION_FAILED, naming the failing fields but not the rules', () => {
    expect.assertions(5);

    try {
      pipe.transform({ age: '5' });
    } catch (error) {
      expect(error).toBeInstanceOf(ApiException);
      const failure = error as ApiException;
      expect(failure.getStatus()).toBe(400);
      expect(failure.code).toBe(ErrorCode.VALIDATION_FAILED);
      expect(failure.details).toEqual([{ path: 'age' }, { path: 'name' }]);
      expect(failure.message).not.toContain('18');
    }
  });

  it('logs the detailed issues at debug level only', () => {
    const debug = vi.spyOn(Logger.prototype, 'debug');

    expect(() => pipe.transform({ age: '5', name: 'Ann' })).toThrow();
    expect(debug).toHaveBeenCalledWith(expect.stringContaining('"minimum":18'));
  });
});
