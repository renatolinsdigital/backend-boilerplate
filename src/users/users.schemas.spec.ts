import {
  emailSchema,
  idSchema,
  loginSchema,
  paginationSchema,
  passwordSchema,
  userRegistrationSchema,
} from './users.schemas';

describe('users.schemas', () => {
  describe('emailSchema', () => {
    it('trims and lower-cases before validating', () => {
      expect(emailSchema.parse('  User@Example.COM  ')).toBe('user@example.com');
    });

    it.each(['', 'not-an-email', 'a@', '@b.com'])('rejects %p', (value) => {
      expect(emailSchema.safeParse(value).success).toBe(false);
    });
  });

  describe('passwordSchema', () => {
    it('accepts a password meeting the complexity rules', () => {
      expect(passwordSchema.safeParse('Password123').success).toBe(true);
    });

    it.each([
      ['too short', 'Pa1'],
      ['no uppercase', 'password123'],
      ['no lowercase', 'PASSWORD123'],
      ['no number', 'PasswordOnly'],
    ])('rejects a password with %s', (_label, value) => {
      expect(passwordSchema.safeParse(value).success).toBe(false);
    });

    it('rejects passwords longer than 72 bytes (bcrypt silently truncates them)', () => {
      expect(passwordSchema.safeParse(`Aa1${'x'.repeat(69)}`).success).toBe(true); // 72 bytes
      expect(passwordSchema.safeParse(`Aa1${'x'.repeat(70)}`).success).toBe(false); // 73 bytes
      expect(passwordSchema.safeParse(`Aa1${'é'.repeat(36)}`).success).toBe(false); // 75 bytes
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
    const valid = { email: 'User@Example.com', password: 'Password123', name: ' John ' };

    it('normalizes the input', () => {
      expect(userRegistrationSchema.parse(valid)).toEqual({
        email: 'user@example.com',
        password: 'Password123',
        name: 'John',
      });
    });

    it('strips a client-supplied role so nobody can self-register as ADMIN', () => {
      const result = userRegistrationSchema.parse({ ...valid, role: 'ADMIN' });

      expect(result).not.toHaveProperty('role');
    });

    it('requires email and password', () => {
      expect(userRegistrationSchema.safeParse({ email: 'a@b.com' }).success).toBe(false);
      expect(userRegistrationSchema.safeParse({ password: 'Password123' }).success).toBe(false);
    });

    it('rejects an empty or overly long name', () => {
      expect(userRegistrationSchema.safeParse({ ...valid, name: '   ' }).success).toBe(false);
      expect(userRegistrationSchema.safeParse({ ...valid, name: 'x'.repeat(101) }).success).toBe(
        false,
      );
    });
  });

  describe('loginSchema', () => {
    it('accepts valid credentials', () => {
      expect(loginSchema.parse({ email: 'A@b.com', password: 'whatever' })).toEqual({
        email: 'a@b.com',
        password: 'whatever',
      });
    });

    it('rejects an empty password', () => {
      expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false);
    });
  });
});
