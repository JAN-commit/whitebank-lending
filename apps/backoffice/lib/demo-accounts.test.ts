import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demo-accounts';

/**
 * Spec staff-sign-in "Every seeded staff user has a button". The seed is read as text, not imported: the back office
 * may import only `ui` (ADR-002 R2, ADR-004 R2 govern imports), so this test is what keeps the copy in step.
 */
const seed = readFileSync(resolve(__dirname, '../../../packages/fixtures/src/seed-data.ts'), 'utf8');
const usersBlock = seed.slice(seed.indexOf('export const SEED_USERS'), seed.indexOf('export const SEED_PRODUCT'));
const seeded = [...usersBlock.matchAll(/email: '([^']+)', name: '([^']+)', role: '([A-Z_]+)'/g)].map(([, email, name, role]) => ({ email, name, role }));

describe('demo accounts on the sign-in screen (restore-demo-shortcuts)', () => {
  it('reads the seeded users', () => {
    expect(seeded.length).toBeGreaterThan(0);
  });
  it('every seeded staff user appears once, with the same name and role, and nothing else appears', () => {
    const accounts = DEMO_ACCOUNTS.map(({ email, name, role }) => ({ email, name, role }));
    expect(new Set(accounts.map((a) => a.email)).size).toBe(accounts.length);
    expect([...accounts].sort((a, b) => a.email.localeCompare(b.email))).toEqual([...seeded].sort((a, b) => a.email.localeCompare(b.email)));
  });
  it('an authority limit in a note matches the seeded limit', () => {
    const limits = Object.fromEntries([...usersBlock.matchAll(/email: '([^']+)'[^\n]*authorityLimitCentavos: pesos\(([\d_]+)\)/g)].map(([, email, n]) => [email, Number(n.replace(/_/g, ''))]));
    expect(Object.keys(limits).length).toBeGreaterThan(0);
    for (const a of DEMO_ACCOUNTS) {
      const shown = a.note?.match(/PHP ([\d,]+) limit/)?.[1];
      if (limits[a.email] !== undefined) expect(shown?.replace(/,/g, '')).toBe(String(limits[a.email]));
      else expect(shown).toBeUndefined();
    }
  });
  it('uses the seeded test password', () => {
    expect(seed).toContain(`DEMO_PASSWORD = '${DEMO_PASSWORD}'`);
  });
});
