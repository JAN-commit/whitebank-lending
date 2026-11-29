/** Staff roles. Enforced in the API (AuthGuard, @Roles); the web apps only use them for display. */
export type Role = 'BRANCH_OFFICER' | 'LOAN_OFFICER' | 'APPROVER' | 'LOAN_OPS' | 'LOAN_OPS_SUPERVISOR';

/**
 * PRD 4.1 "Loan operations": loan ops close, book and disburse; a loan operations supervisor does all of that and is the
 * only one who approves (confirms) each booking as checker. One list for the API (@Roles, case visibility) and the back
 * office (sidebar, queues, case panels), so the two loan ops roles cannot drift apart.
 */
export const LOAN_OPS_ROLES: readonly Role[] = ['LOAN_OPS', 'LOAN_OPS_SUPERVISOR'];
/** The only role that may confirm a booking or retry a failed one (maker-checker still applies on top). */
export const BOOKING_CHECKER_ROLE: Role = 'LOAN_OPS_SUPERVISOR';
export const isLoanOps = (role: Role | string): boolean => (LOAN_OPS_ROLES as readonly string[]).includes(role);
