import { DEFAULT_CORS_ORIGINS, validateEnv } from './env.validation';

describe('validateEnv', () => {
  const valid = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    JWT_SECRET: 'x'.repeat(32),
  };

  it('applies defaults', () => {
    expect(validateEnv(valid)).toMatchObject({
      ...valid,
      JWT_EXPIRES_IN: '7d',
      NODE_ENV: 'development',
      PORT: 3000,
      CORS_ORIGINS: DEFAULT_CORS_ORIGINS,
    });
  });

  it('coerces PORT to a number', () => {
    expect(validateEnv({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'change-me' })).toThrow(
      'JWT_SECRET must be at least 32 characters',
    );
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });

  it.each([{ PORT: '0' }, { PORT: 'abc' }, { NODE_ENV: 'staging' }, { LOG_LEVEL: 'loud' }])(
    'rejects %j',
    (override) => {
      expect(() => validateEnv({ ...valid, ...override })).toThrow('Environment validation failed');
    },
  );
});
