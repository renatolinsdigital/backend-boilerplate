-- The integration tests delete every row, so they get a database of their own.
-- Its name must contain "test": the tests and scripts/migrate-test-db.mjs refuse anything else.
CREATE DATABASE boilerplate_test;
