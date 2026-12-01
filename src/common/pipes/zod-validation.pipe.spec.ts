import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, Logger } from '@nestjs/common';
import { z } from 'zod';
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

  it('throws a generic BadRequestException without disclosing the rules', () => {
    expect.assertions(3);

    try {
      pipe.transform({ age: '5', name: 'Ann' });
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).message).toBe(
        'Invalid request format. Please check your input',
      );
      expect((error as BadRequestException).message).not.toContain('18');
    }
  });
});
