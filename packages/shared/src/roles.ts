/** Staff roles, the PRD 4.1 rows in scope. Enforced in the API (AuthGuard, @Roles); the web apps only use them for display. */
export type Role = 'BRANCH_OFFICER' | 'LOAN_OFFICER' | 'APPROVER' | 'LOAN_OPS';

/**
 * PRD 4.1 "Loan operations": one role closes, books and disburses. Any loan ops user may prepare (maker) or confirm
 * (checker) a booking, never both on the same booking (maker-checker, checked in the API and the database). One list
 * for the API (@Roles, case visibility) and the back office (sidebar, queues, case panels).
 */
export const LOAN_OPS_ROLES: readonly Role[] = ['LOAN_OPS'];
export const isLoanOps = (role: Role | string): boolean => (LOAN_OPS_ROLES as readonly string[]).includes(role);
