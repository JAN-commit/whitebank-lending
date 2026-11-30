import type { Role, Status, User } from '@whitebank/ui/types';
import type { QueueItem } from './types-list';
import { CLOSED } from '@whitebank/ui/format';

/**
 * Which cases each role works on, as in the prototype's work queues. Presentation only: the API decides what each
 * role may see (canView) and do (@Roles); these lists just sort that into "my queue" and "team queue".
 */
const OPEN = (a: QueueItem) => !CLOSED.includes(a.status);
const has = (...s: Status[]) => (a: QueueItem) => s.includes(a.status);

export const BOOKING_STATUSES: Status[] = ['READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK'];
export const EXCEPTION_STATUSES: Status[] = ['BOOKING_FAILED', 'BOOKED'];

export function myQueue(user: User, apps: QueueItem[]): QueueItem[] {
  switch (user.role) {
    case 'BRANCH_OFFICER': return apps.filter((a) => a.createdById === user.id && OPEN(a));
    case 'LOAN_OFFICER': return apps.filter((a) => has('REFERRED', 'INFO_REQUESTED', 'PENDING_MANUAL_REVIEW', 'APPROVED')(a) || (a.status === 'DRAFT' && a.createdById === user.id));
    case 'APPROVER': return apps.filter(has('RECOMMENDED'));
    // Loan ops prepares, checks bookings another user prepared, and follows up exceptions (one role, PRD 4.1).
    case 'LOAN_OPS': return apps.filter(has(...BOOKING_STATUSES, ...EXCEPTION_STATUSES));
    default: return [];
  }
}

export function teamQueue(user: User, apps: QueueItem[]): QueueItem[] {
  switch (user.role) {
    case 'BRANCH_OFFICER': return apps.filter(OPEN);
    case 'LOAN_OFFICER': return apps.filter((a) => OPEN(a) && a.status !== 'DRAFT');
    case 'APPROVER': return apps.filter(has('RECOMMENDED'));
    case 'LOAN_OPS': return apps.filter(has('APPROVED', ...BOOKING_STATUSES, ...EXCEPTION_STATUSES));
    default: return [];
  }
}

/** Who holds the case now, for the queue's Owner column (no individual assignment in this release). */
export function ownerOf(a: QueueItem): string {
  switch (a.status) {
    case 'DRAFT': return a.createdByName ?? 'Unassigned';
    case 'SUBMITTED': return 'Decision engine';
    case 'PENDING_MANUAL_REVIEW': case 'REFERRED': case 'APPROVED': return 'Loan officers';
    case 'INFO_REQUESTED': return 'Borrower (documents)';
    case 'RECOMMENDED': return 'Approvers';
    case 'READY_FOR_BOOKING': case 'BOOKING_PENDING_CHECK': case 'BOOKING_FAILED': case 'BOOKED': return 'Credit administration';
    default: return '-';
  }
}

export const DESC: Record<Role, string> = {
  BRANCH_OFFICER: 'Applications you captured at the branch, including drafts that still need consents or documents.',
  LOAN_OFFICER: 'Referred cases and offers waiting for the borrower. Open a case to review, recommend a decision or record acceptance.',
  APPROVER: 'Recommendations waiting for you.',
  LOAN_OPS: 'Approved and signed loans to book and disburse: prepare bookings, confirm bookings another user prepared and retry failed ones.',
  COMPLIANCE: 'Cases to read for compliance review. Compliance does not change a case.',
  CREDIT_RISK: 'Credit risk works on rule sets and automation, not on cases.',
  TENANT_ADMIN: 'The tenant administrator works on configuration, not on cases.',
  COLLECTIONS: 'Collections works delinquent loans, not applications.',
};

/** Badge counts for the sidebar. */
export function navCounts(user: User, apps: QueueItem[]) {
  return {
    queues: myQueue(user, apps).length,
    approvals: apps.filter((a) => a.status === 'RECOMMENDED' && a.committeeVotes == null).length, // secured cases go to the Committee screen
    booking: apps.filter(has(...BOOKING_STATUSES)).length,
    exceptions: apps.filter(has(...EXCEPTION_STATUSES)).length,
  };
}

/** Where each role lands after sign-in: Home, which shows that role's own work (spec staff-sign-in, revamp-ui D10). */
export const LANDING: Record<Role, string> = {
  BRANCH_OFFICER: '/home', LOAN_OFFICER: '/home', APPROVER: '/home', LOAN_OPS: '/home',
  COMPLIANCE: '/home', CREDIT_RISK: '/home', TENANT_ADMIN: '/home', COLLECTIONS: '/home',
};
