import dataSource from '../database/data-source';
import { resetAndSeed, seed } from './seed';

/** pnpm --filter @whitebank/api seed [-- --reset] */
async function main() {
  await dataSource.initialize();
  await dataSource.runMigrations();
  if (process.argv.includes('--reset')) await resetAndSeed(dataSource);
  else await seed(dataSource);
  await dataSource.destroy();
  console.log('Seed complete');
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
