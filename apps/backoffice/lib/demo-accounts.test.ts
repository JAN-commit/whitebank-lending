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
  it('shows only the name and role: no account carries a label such as maker, checker or a limit (Andrei, 30 Nov 2026)', () => {
    for (const a of DEMO_ACCOUNTS) expect(Object.keys(a).sort()).toEqual(['email', 'name', 'role']);
  });
  it('uses the seeded test password', () => {
    expect(seed).toContain(`DEMO_PASSWORD = '${DEMO_PASSWORD}'`);
  });
});
