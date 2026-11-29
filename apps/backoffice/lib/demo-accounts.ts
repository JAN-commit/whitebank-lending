import type { DemoAccount } from '@whitebank/ui/login-screen';

/**
 * Seeded staff users offered as one-click fills on the sign-in screen (spec staff-sign-in "Demo accounts fill the
 * form", change restore-demo-shortcuts). Synthetic people and a test-only password. A copy of `SEED_USERS` in
 * `packages/fixtures`, because the back office may import only `ui` (ADR-002 R2); `demo-accounts.test.ts` fails if the
 * two drift. The API has no public staff list.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { name: 'Paolo Tan', role: 'LOAN_OFFICER', email: 'paolo.tan@whitebank.test' },
  { name: 'Andrea Lim', role: 'LOAN_OFFICER', email: 'andrea.officer@whitebank.test', note: 'second officer' },
  { name: 'Grace Lim', role: 'BRANCH_OFFICER', email: 'grace.branch@whitebank.test' },
  { name: 'Rina Aquino', role: 'APPROVER', email: 'rina.aquino@whitebank.test', note: 'PHP 1,000,000 limit' },
  { name: 'Miguel Torres', role: 'APPROVER', email: 'miguel.torres@whitebank.test', note: 'PHP 150,000 limit' },
  { name: 'Marco Bautista', role: 'LOAN_OPS', email: 'marco.bautista@whitebank.test', note: 'booking maker' },
  { name: 'Ella Reyes', role: 'LOAN_OPS_SUPERVISOR', email: 'ella.reyes@whitebank.test', note: 'booking checker' },
  { name: 'Lorna Pineda', role: 'LOAN_OPS_SUPERVISOR', email: 'lorna.pineda@whitebank.test', note: 'second checker' },
];

/** The shared test-only password of every seeded user (`DEMO_PASSWORD` in `packages/fixtures`). */
export const DEMO_PASSWORD = 'demo1234';
