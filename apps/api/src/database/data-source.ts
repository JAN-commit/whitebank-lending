import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { BASE_ENTITIES, MIGRATIONS } from '@whitebank/base';
import { SIM_ENTITIES } from '../simulators/sim-entities';

/** Feature module entities plus the simulator fakes' own tables. */
export const ENTITIES = [...BASE_ENTITIES, ...SIM_ENTITIES];

export const dataSourceOptions = (url = process.env.DATABASE_URL): DataSourceOptions => ({
  type: 'postgres',
  url: url ?? 'postgres://whitebank:whitebank@localhost:5433/whitebank',
  entities: ENTITIES,
  migrations: MIGRATIONS,
  synchronize: false,
});

/** Used by the TypeORM CLI (migration:generate / migration:run). */
export default new DataSource(dataSourceOptions());
