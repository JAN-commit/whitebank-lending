/** Staff roles. Enforced in the API (AuthGuard, @Roles); the web apps only use them for display. */
export type Role =
  | 'BRANCH_OFFICER'
  | 'LOAN_OFFICER'
  | 'APPROVER'
  | 'LOAN_OPS'
  | 'COMPLIANCE'
  | 'CREDIT_RISK'
  | 'TENANT_ADMIN'
  | 'COLLECTIONS';

/**
 * PRD 4.1 "Loan operations": one role closes, books and disburses. Any loan ops user may prepare (maker) or confirm
 * (checker) a booking, never both on the same booking (maker-checker, checked in the API and the database). One list
 * for the API (@Roles, case visibility) and the back office (sidebar, queues, case panels).
 */
export const LOAN_OPS_ROLES: readonly Role[] = ['LOAN_OPS'];
export const isLoanOps = (role: Role | string): boolean => (LOAN_OPS_ROLES as readonly string[]).includes(role);

/**
 * PRD 4.1: roles with view-only access to Reports (LND-RPT). One list for the API (@Roles on ReportsController) and the
 * back office sidebar, so they cannot drift apart. Branch officers and loan operations have no Reports access.
 */
export const REPORT_ROLES: readonly Role[] = ['LOAN_OFFICER', 'APPROVER', 'COLLECTIONS', 'CREDIT_RISK', 'COMPLIANCE', 'TENANT_ADMIN'];

/**
 * Spec simulator-control: only these roles change a simulated service mode (PUT /simulators/:service). Every staff user
 * may still read the modes. One list for the API (@Roles) and the back office "Simulated services" link.
 */
export const SIMULATOR_CONTROL_ROLES: readonly Role[] = ['TENANT_ADMIN'];
