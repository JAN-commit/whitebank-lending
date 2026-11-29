import { DataSource, QueryRunner } from 'typeorm';
import { TEST_DB_URL, TEST_DB_LOCK_KEY } from './test-db';

/**
 * Every e2e suite truncates and re-seeds the shared test database. Two `pnpm test` runs at once
 * (two terminals, two agent sessions) would wipe each other's data mid-test and deadlock.
 * This holds a Postgres advisory lock for the whole jest run, so a second run waits for the first.
 */
declare global {
  var __E2E_LOCK__: { ds: DataSource; runner: QueryRunner } | undefined;
}

export default async function globalSetup(): Promise<void> {
  const ds = new DataSource({ type: 'postgres', url: TEST_DB_URL, poolSize: 1 });
  await ds.initialize();
  const runner = ds.createQueryRunner();
  await runner.connect();
  const [{ locked }] = await runner.query(`SELECT pg_try_advisory_lock($1) AS locked`, [TEST_DB_LOCK_KEY]);
  if (!locked) {
    console.log('\n[e2e] Another test run is using the test database; waiting for it to finish...');
    await runner.query(`SELECT pg_advisory_lock($1)`, [TEST_DB_LOCK_KEY]);
  }
  globalThis.__E2E_LOCK__ = { ds, runner };
}
