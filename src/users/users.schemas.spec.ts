import { describe, expect, it } from 'vitest';
import {
  emailSchema,
  idSchema,
  paginationSchema,
  passwordSchema,
  userRegistrationSchema,
} from './users.schemas';
import { isWeakPassword } from './weak-passwords';

describe('users.schemas', () => {
  describe('emailSchema', () => {
    it('trims and lower-cases before validating', () => {
      expect(emailSchema.parse('  User@Example.COM  ')).toBe('user@example.com');
    });

    it.each(['', 'not-an-email', 'a@', '@b.com'])('rejects %p', (value) => {
      expect(emailSchema.safeParse(value).success).toBe(false);
    });
  });

  describe('passwordSchema (NIST SP 800-63B-4: length, not composition)', () => {
    it.each([
      'a long and unusual passphrase',
      'alllowercaseandnothingelse', // no forced upper case, digit or symbol
      '123456789-ten-words-long',
      'x'.repeat(14) + 'Q', // exactly 15
      `${'senha-secreta-'.repeat(18)}!`.slice(0, 256), // 256 characters
    ])('accepts %p', (value) => {
      expect(passwordSchema.safeParse(value).success).toBe(true);
    });

    it('requires at least 15 characters', () => {
      expect(passwordSchema.safeParse('x'.repeat(14)).success).toBe(false);
      expect(passwordSchema.safeParse('Password123!').success).toBe(false);
    });

    it('accepts up to 256 characters and no more', () => {
      expect(passwordSchema.safeParse('Ab1'.repeat(85) + 'z').success).toBe(true); // 256
      expect(passwordSchema.safeParse('Ab1'.repeat(85) + 'zz').success).toBe(false); // 257
    });

    it.each(['passwordpassword', 'aaaaaaaaaaaaaaaa', 'abcabcabcabcabcabc', '123456789012345'])(
      'rejects the predictable password %p',
      (value) => {
        expect(passwordSchema.safeParse(value).success).toBe(false);
      },
    );
  });

  describe('isWeakPassword', () => {
    it('is case-insensitive', () => {
      expect(isWeakPassword('PasswordPassword')).toBe(true);
    });

    it('does not flag a normal passphrase', () => {
      expect(isWeakPassword('correct horse battery staple!')).toBe(false);
    });
  });

  describe('idSchema', () => {
    it('coerces numeric strings', () => {
      expect(idSchema.parse('42')).toBe(42);
    });

    it.each(['0', '-1', '1.5', 'abc', '2147483648'])('rejects %p', (value) => {
      expect(idSchema.safeParse(value).success).toBe(false);
    });

    it('accepts the largest PostgreSQL integer', () => {
      expect(idSchema.parse('2147483647')).toBe(2_147_483_647);
    });
  });

  describe('paginationSchema', () => {
    it('applies defaults when values are missing', () => {
      expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 10 });
    });

    it('coerces query strings to numbers', () => {
      expect(paginationSchema.parse({ page: '3', limit: '25' })).toEqual({ page: 3, limit: 25 });
    });

    it.each([
      { page: '0' },
      { page: '-1' },
      { page: 'abc' },
      { page: '2.5' },
      { limit: '0' },
      { limit: '1001' },
      { limit: 'xyz' },
      { limit: '10.5' },
    ])('rejects %j', (query) => {
      expect(paginationSchema.safeParse(query).success).toBe(false);
    });

    it('accepts the limit boundaries', () => {
      expect(paginationSchema.safeParse({ limit: '1' }).success).toBe(true);
      expect(paginationSchema.safeParse({ limit: '1000' }).success).toBe(true);
    });
  });

  describe('userRegistrationSchema', () => {
    const valid = {
      email: 'User@Example.com',
      password: 'a long and unusual passphrase',
      name: ' John ',
    };

    it('normalizes the input', () => {
      expect(userRegistrationSchema.parse(valid)).toEqual({
        email: 'user@example.com',
        password: 'a long and unusual passphrase',
        name: 'John',
      });
    });

    it('strips a client-supplied role so nobody can self-register as ADMIN', () => {
      const result = userRegistrationSchema.parse({ ...valid, role: 'ADMIN' });

      expect(result).not.toHaveProperty('role');
    });

    it('requires email and password', () => {
      expect(userRegistrationSchema.safeParse({ email: 'a@b.com' }).success).toBe(false);
      expect(userRegistrationSchema.safeParse({ password: valid.password }).success).toBe(false);
    });

    it('rejects a password that contains the email name', () => {
      const result = userRegistrationSchema.safeParse({
        email: 'mariana@example.com',
        password: 'my-name-is-Mariana-ok',
      });

      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual(['password']);
    });

    it('does not apply the email-name rule to very short names', () => {
      expect(
        userRegistrationSchema.safeParse({
          ...valid,
          email: 'ana@example.com',
          password: 'banana-split-and-cream',
        }).success,
      ).toBe(true);
    });

    it('rejects an empty or overly long name', () => {
      expect(userRegistrationSchema.safeParse({ ...valid, name: '   ' }).success).toBe(false);
      expect(userRegistrationSchema.safeParse({ ...valid, name: 'x'.repeat(101) }).success).toBe(
        false,
      );
    });
  });
});
