import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_VERSION } from './version';

const root = join(__dirname, '..', '..', '..');
const versionOf = (dir: string) => (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version?: string }).version;

/** One product version: the constant the screens and the health check show must match every package.json. */
describe('APP_VERSION', () => {
  it('is a plain MAJOR.MINOR.PATCH version', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('matches the root package.json and every app and package', () => {
    const dirs = [root, ...['apps', 'packages'].flatMap((d) => readdirSync(join(root, d)).map((n) => join(root, d, n)))]
      .filter((dir) => { try { readFileSync(join(dir, 'package.json')); return true; } catch { return false; } });
    expect(dirs.length).toBeGreaterThan(10);
    for (const dir of dirs) expect({ dir, version: versionOf(dir) }).toEqual({ dir, version: APP_VERSION });
  });
});
