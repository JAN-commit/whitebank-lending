/** Shared by the harness and the run-wide lock so both point at the same database. */
export const TEST_DB_URL = process.env.TEST_DATABASE_URL ?? 'postgres://whitebank:whitebank@localhost:5433/whitebank_test';

/** Arbitrary constant key for pg_advisory_lock; only the e2e runner uses it. */
export const TEST_DB_LOCK_KEY = 7_270_001;
