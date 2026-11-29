import { TEST_DB_LOCK_KEY } from './test-db';

/** Releases the run-wide lock taken in global-setup.ts (closing the connection would also release it). */
export default async function globalTeardown(): Promise<void> {
  const lock = globalThis.__E2E_LOCK__;
  if (!lock) return;
  await lock.runner.query(`SELECT pg_advisory_unlock($1)`, [TEST_DB_LOCK_KEY]);
  await lock.runner.release();
  await lock.ds.destroy();
  globalThis.__E2E_LOCK__ = undefined;
}
