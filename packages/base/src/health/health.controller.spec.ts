import { DataSource } from 'typeorm';
import { APP_VERSION } from '@whitebank/shared';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports ok and the product version when the database answers', async () => {
    const db = { query: jest.fn().mockResolvedValue([{ '?column?': 1 }]) } as unknown as DataSource;
    await expect(new HealthController(db).check()).resolves.toEqual({ status: 'ok', db: 'up', version: APP_VERSION });
  });
});
