import { describe, expect, it, vi } from 'vitest';
import { buildCorsOptions, parseCorsOrigins } from './cors';

type OriginCallback = (error: Error | null, allow?: boolean) => void;
type OriginFn = (origin: string | undefined, callback: OriginCallback) => void;

describe('cors', () => {
  describe('parseCorsOrigins', () => {
    it('splits on commas, trims and drops empty entries', () => {
      expect(parseCorsOrigins(' http://a.com , http://b.com,, ')).toEqual([
        'http://a.com',
        'http://b.com',
      ]);
    });
  });

  describe('buildCorsOptions', () => {
    const check = (options: ReturnType<typeof buildCorsOptions>, origin?: string) => {
      const callback = vi.fn();
      (options.origin as OriginFn)(origin, callback);
      return callback;
    };

    it('allows listed origins and rejects others without raising an error', () => {
      const options = buildCorsOptions(['http://a.com']);

      expect(check(options, 'http://a.com')).toHaveBeenCalledWith(null, true);
      expect(check(options, 'http://evil.com')).toHaveBeenCalledWith(null, false);
      expect(options.credentials).toBe(true);
    });

    it('allows requests without an Origin header', () => {
      expect(check(buildCorsOptions(['http://a.com']))).toHaveBeenCalledWith(null, true);
    });

    it('disables credentials for the "*" wildcard instead of reflecting every origin', () => {
      const options = buildCorsOptions(['*']);

      expect(options.origin).toBe('*');
      expect(options.credentials).toBe(false);
    });
  });
});
