import dataSource from '../database/data-source';
import { seedDemoCases } from './demo-cases';
import { resetAndSeed, seed } from './seed';

/** pnpm --filter @whitebank/api seed [-- --reset] [--demo-cases] */
async function main() {
  await dataSource.initialize();
  await dataSource.runMigrations();
  if (process.argv.includes('--reset')) await resetAndSeed(dataSource);
  else await seed(dataSource);
  await dataSource.destroy();
  console.log('Seed complete');
  // Demo cases go through the real API, so they need reference data first and a reset to start clean.
  if (process.argv.includes('--demo-cases')) await seedDemoCases();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
