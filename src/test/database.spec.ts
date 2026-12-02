import { describe, expect, it } from 'vitest';
import { assertSafeTestDatabase } from './database';

describe('assertSafeTestDatabase', () => {
  it.each([
    'postgresql://u:p@localhost:5432/boilerplate_test?schema=public',
    'postgresql://u:p@db.internal/TEST_app',
    'postgresql://u:p@localhost/app_test_2',
  ])('accepts a database whose name contains "test": %s', (url) => {
    expect(() => assertSafeTestDatabase(url)).not.toThrow();
  });

  it.each([
    'postgresql://u:p@localhost:5432/boilerplate_db?schema=public',
    'postgresql://u:p@localhost/postgres',
    'postgresql://u:p@prod.example.com/production',
  ])('refuses any other database, because the tests delete every row: %s', (url) => {
    expect(() => assertSafeTestDatabase(url)).toThrow(/Refusing to run against database/);
  });

  it('judges the database name, not the host or the user', () => {
    expect(() =>
      assertSafeTestDatabase('postgresql://test:test@test-host/boilerplate_db'),
    ).toThrow();
  });
});
