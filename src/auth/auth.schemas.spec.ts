import { describe, expect, it } from 'vitest';
import { loginSchema, refreshTokenSchema } from './auth.schemas';

describe('auth.schemas', () => {
  describe('loginSchema', () => {
    it('accepts valid credentials and normalizes the email', () => {
      expect(loginSchema.parse({ email: ' A@b.com ', password: 'whatever' })).toEqual({
        email: 'a@b.com',
        password: 'whatever',
      });
    });

    it.each([
      { email: 'a@b.com', password: '' },
      { email: 'a@b.com', password: 'x'.repeat(129) },
      { email: 'not-an-email', password: 'whatever' },
      { password: 'whatever' },
    ])('rejects %j', (body) => {
      expect(loginSchema.safeParse(body).success).toBe(false);
    });
  });

  describe('refreshTokenSchema', () => {
    it('accepts a token', () => {
      expect(refreshTokenSchema.parse({ refresh_token: 'abc' })).toEqual({ refresh_token: 'abc' });
    });

    it.each([{}, { refresh_token: '' }, { refresh_token: 'x'.repeat(513) }, { refresh_token: 1 }])(
      'rejects %j',
      (body) => {
        expect(refreshTokenSchema.safeParse(body).success).toBe(false);
      },
    );
  });
});
