/**
 * Which case actions and screens a signed-in user is shown (spec permission-aware-actions, design D2 of revamp-ui).
 * One place for every screen, so the screens cannot drift apart. Cosmetic only: the API checks role, status,
 * maker-checker and the authority limit again on every call, in the same order (review.service; booking.service, merge-loan-ops-roles D3).
 * Pure: no React, no fetch, so it is unit tested in can.spec.ts.
 */
import { REPORT_ROLES, SIMULATOR_CONTROL_ROLES } from '@whitebank/shared';
import type { Role, Status } from './types';

/** Every action button a case screen can show. */
export type CaseAction =
  | 'editDraft' | 'retryDecision' | 'requestInfo' | 'recommend' | 'simulateUpload' | 'recordAcceptance'
  | 'approve' | 'decline' | 'return'
  | 'prepareBooking' | 'confirmBooking' | 'retryBooking'
  // F5 secured home loan (restore-full-scope): collateral, committee vote, and the closing steps before booking.
  | 'registerCollateral' | 'orderAppraisal' | 'committeeVote' | 'recordLien' | 'recordInsurance' | 'conditionsMet';

/** Why an action is hidden. Only `maker` and `limit` carry a note for the user. */
export type HideReason = 'role' | 'status' | 'maker' | 'limit' | 'recommendation' | 'secured' | 'done';

export interface Permission { show: boolean; reason?: HideReason; note?: string }

/** The user fields the decision needs (all in the session the API returns at sign-in). */
export interface PermissionUser { id: string; role: Role; authorityLimitCentavos: number | null }

/** The case fields the decision needs (all in the case detail the API returns). */
export interface PermissionCase {
  application: { status: Status; product?: { secured?: boolean }; committeeResolution?: { outcome: string; conditionsMetAt: string | null } | null };
  recommendations: { officerId: string; action: string; amountCentavos: number | null; active: boolean }[];
  booking: { preparedById: string } | null;
  /** F5: present on a secured case once collateral is registered. */
  collateral?: { appraisedValueCentavos: number | null; lienStatus: string; fireInsurance: string; mriInsurance: string } | null;
  committee?: { votes: { approverId: string }[] } | null;
}

/** Back office screens, by the path the sidebar links to. */
export type ScreenKey = '/home' | '/queues' | '/sla' | '/applications' | '/applications/new' | '/approvals' | '/booking' | '/disbursements' | '/exceptions' | '/simulators'
  // Restored flows (restore-full-scope): F4 intake, F5 committee, F6 compliance, F8 decisioning, F7 collections, reports.
  | '/intake' | '/committee' | '/aml' | '/audit' | '/decisioning'
  | '/collections' | '/collections/queue' | '/collections/restructuring' | '/collections/write-off'
  | '/reports/funnel' | '/reports/turnaround' | '/reports/decisions' | '/reports/portfolio' | '/reports/collections';

export const NOTE = {
  makerApproval: 'You prepared this case. Another approver must decide.',
  makerBooking: 'You prepared this booking. Another loan operations user must confirm.',
  limit: 'Above your approval limit. Needs a higher approver.',
} as const;

const OFFICERS: Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER'];
/** The roles that work cases (queues, SLA, case actions). The restored roles do not. */
const ALL: Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS'];
const EVERY: Role[] = [...ALL, 'COMPLIANCE', 'CREDIT_RISK', 'TENANT_ADMIN', 'COLLECTIONS'];
const REPORTS: Role[] = [...REPORT_ROLES];
const LOAN_OPS: Role[] = ['LOAN_OPS'];

/** Who may ever use each action, and in which statuses the API accepts it. */
const RULES: Record<CaseAction, { roles: Role[]; statuses: Status[] }> = {
  editDraft: { roles: OFFICERS, statuses: ['DRAFT'] },
  retryDecision: { roles: ['LOAN_OFFICER'], statuses: ['SUBMITTED', 'PENDING_MANUAL_REVIEW'] },
  requestInfo: { roles: ['LOAN_OFFICER'], statuses: ['REFERRED'] },
  recommend: { roles: ['LOAN_OFFICER'], statuses: ['REFERRED'] },
  simulateUpload: { roles: ['LOAN_OFFICER'], statuses: ['INFO_REQUESTED'] },
  recordAcceptance: { roles: ['LOAN_OFFICER'], statuses: ['APPROVED'] },
  approve: { roles: ['APPROVER'], statuses: ['RECOMMENDED'] },
  decline: { roles: ['APPROVER'], statuses: ['RECOMMENDED'] },
  return: { roles: ['APPROVER'], statuses: ['RECOMMENDED'] },
  prepareBooking: { roles: LOAN_OPS, statuses: ['READY_FOR_BOOKING'] },
  confirmBooking: { roles: LOAN_OPS, statuses: ['BOOKING_PENDING_CHECK'] },
  retryBooking: { roles: LOAN_OPS, statuses: ['BOOKING_FAILED', 'BOOKED'] },
  registerCollateral: { roles: ['LOAN_OFFICER'], statuses: ['REFERRED', 'INFO_REQUESTED'] },
  orderAppraisal: { roles: ['LOAN_OFFICER'], statuses: ['REFERRED', 'INFO_REQUESTED'] },
  committeeVote: { roles: ['APPROVER'], statuses: ['RECOMMENDED'] },
  recordLien: { roles: LOAN_OPS, statuses: ['APPROVED', 'READY_FOR_BOOKING'] },
  recordInsurance: { roles: LOAN_OPS, statuses: ['APPROVED', 'READY_FOR_BOOKING'] },
  conditionsMet: { roles: LOAN_OPS, statuses: ['APPROVED', 'READY_FOR_BOOKING'] },
};
const SECURED_ONLY: CaseAction[] = ['registerCollateral', 'orderAppraisal', 'committeeVote', 'recordLien', 'recordInsurance', 'conditionsMet'];

const APPROVAL: CaseAction[] = ['approve', 'decline', 'return'];
const CHECKER: CaseAction[] = ['confirmBooking', 'retryBooking'];

const hide = (reason: HideReason, note?: string): Permission => (note ? { show: false, reason, note } : { show: false, reason });

/**
 * Order follows the API: role, then status, then maker-checker, then the authority limit (approval). For booking the
 * only rule after status is maker-checker (merge-loan-ops-roles). Over the limit hides approve, decline and return
 * (John's decision D3 of revamp-ui; stricter than the API, which refuses only approve).
 */
export function can(user: PermissionUser, action: CaseAction, detail: PermissionCase): Permission {
  const rule = RULES[action];
  if (!rule.roles.includes(user.role)) return hide('role');
  if (!rule.statuses.includes(detail.application.status)) return hide('status');

  // F5: a secured case is decided by the committee (no single approval) and has its own collateral steps.
  const secured = !!detail.application.product?.secured;
  if (SECURED_ONLY.includes(action) && !secured) return hide('secured');
  if (APPROVAL.includes(action) && secured) return hide('secured');
  const c = detail.collateral;
  if (action === 'registerCollateral' && c) return hide('done');
  if (action === 'orderAppraisal' && (!c || c.appraisedValueCentavos != null)) return hide(c ? 'done' : 'status');
  if (action === 'committeeVote' && (detail.committee?.votes ?? []).some((v) => v.approverId === user.id)) return hide('done');
  if (['recordLien', 'recordInsurance'].includes(action) && !c) return hide('status');
  if (action === 'recordLien' && c?.lienStatus === 'REGISTERED') return hide('done');
  if (action === 'recordInsurance' && c?.fireInsurance === 'ASSIGNED' && c?.mriInsurance === 'ASSIGNED') return hide('done');
  if (action === 'conditionsMet') {
    const r = detail.application.committeeResolution;
    if (r?.outcome !== 'APPROVED') return hide('status');
    if (r.conditionsMetAt) return hide('done');
  }

  if (APPROVAL.includes(action)) {
    const rec = detail.recommendations.find((r) => r.active);
    if (!rec) return hide('status');
    if (rec.officerId === user.id) return hide('maker', NOTE.makerApproval);
    if ((rec.amountCentavos ?? 0) > (user.authorityLimitCentavos ?? 0)) return hide('limit', NOTE.limit);
    if (action === 'approve' && rec.action === 'DECLINE') return hide('recommendation');
  }

  if (CHECKER.includes(action)) {
    if (detail.booking && detail.booking.preparedById === user.id) return hide('maker', NOTE.makerBooking);
  }
  return { show: true };
}

/** The first note among `actions` (what to show in place of hidden buttons), or null when none applies. */
export function noteFor(user: PermissionUser, actions: CaseAction[], detail: PermissionCase): string | null {
  for (const a of actions) {
    const p = can(user, a, detail);
    if (p.note) return p.note;
  }
  return null;
}

/** Back office screens per role. The sidebar and the landing page read this; the API checks access again. */
const SCREENS: Record<ScreenKey, Role[]> = {
  '/home': EVERY,
  '/queues': ALL,
  '/sla': ALL,
  // Compliance reads the case list and case detail but never changes a case (spec compliance-escalation).
  '/applications': ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'COMPLIANCE'],
  '/applications/new': OFFICERS,
  '/approvals': ['APPROVER'],
  '/booking': LOAN_OPS,
  '/disbursements': LOAN_OPS,
  '/exceptions': LOAN_OPS,
  // Spec simulator-control: only the tenant admin and the loan operations supervisor change a simulator.
  '/simulators': [...SIMULATOR_CONTROL_ROLES],
  '/intake': OFFICERS, // spec partner-intake: branch and loan officers
  '/committee': ['APPROVER'], // spec home-loan-committee: any approver votes
  '/aml': ['COMPLIANCE'],
  '/audit': ['COMPLIANCE'],
  '/decisioning': ['CREDIT_RISK', 'TENANT_ADMIN', 'COMPLIANCE'], // spec rule-governance: compliance reads only
  '/collections': ['COLLECTIONS'],
  '/collections/queue': ['COLLECTIONS'],
  // Approvers decide restructures and write-offs from these lists (spec collections).
  '/collections/restructuring': ['COLLECTIONS', 'APPROVER'],
  '/collections/write-off': ['COLLECTIONS', 'APPROVER'],
  // PRD 4.1 report roles, the same list the API checks (spec reporting).
  '/reports/funnel': REPORTS,
  '/reports/turnaround': REPORTS,
  '/reports/decisions': REPORTS,
  '/reports/portfolio': REPORTS,
  '/reports/collections': REPORTS,
};

export function canOpen(role: Role, screen: ScreenKey): boolean {
  return SCREENS[screen].includes(role);
}

export function screensFor(role: Role): ScreenKey[] {
  return (Object.keys(SCREENS) as ScreenKey[]).filter((s) => canOpen(role, s));
}

