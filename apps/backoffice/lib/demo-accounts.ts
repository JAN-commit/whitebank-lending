import type { DemoAccount } from '@whitebank/ui/login-screen';

/**
 * Seeded staff users offered as one-click fills on the sign-in screen (spec staff-sign-in "Demo accounts fill the
 * form", change restore-demo-shortcuts). Synthetic people and a test-only password. A copy of `SEED_USERS` in
 * `packages/fixtures`, because the back office may import only `ui` (ADR-002 R2); `demo-accounts.test.ts` fails if the
 * two drift. The API has no public staff list.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { name: 'Paolo Tan', role: 'LOAN_OFFICER', email: 'paolo.tan@whitebank.test' },
  { name: 'Andrea Lim', role: 'LOAN_OFFICER', email: 'andrea.officer@whitebank.test' },
  { name: 'Grace Lim', role: 'BRANCH_OFFICER', email: 'grace.branch@whitebank.test' },
  { name: 'Rina Aquino', role: 'APPROVER', email: 'rina.aquino@whitebank.test' },
  { name: 'Miguel Torres', role: 'APPROVER', email: 'miguel.torres@whitebank.test' },
  { name: 'Marco Bautista', role: 'LOAN_OPS', email: 'marco.bautista@whitebank.test' },
  { name: 'Ella Reyes', role: 'LOAN_OPS', email: 'ella.reyes@whitebank.test' },
  { name: 'Lorna Pineda', role: 'LOAN_OPS', email: 'lorna.pineda@whitebank.test' },
  { name: 'Ben Castro', role: 'APPROVER', email: 'ben.castro@whitebank.test' },
  { name: 'Diane Yu', role: 'COMPLIANCE', email: 'diane.yu@whitebank.test' },
  { name: 'Celia Ortiz', role: 'CREDIT_RISK', email: 'celia.ortiz@whitebank.test' },
  { name: 'Leo Santiago', role: 'TENANT_ADMIN', email: 'leo.santiago@whitebank.test' },
  { name: 'Jun Ramos', role: 'COLLECTIONS', email: 'jun.ramos@whitebank.test' },
];

/** The shared test-only password of every seeded user (`DEMO_PASSWORD` in `packages/fixtures`). */
export const DEMO_PASSWORD = 'demo1234';
