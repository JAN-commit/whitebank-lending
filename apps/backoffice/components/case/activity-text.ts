import { labelOf, CONSENT_CHANNEL_LABEL, CONSENT_LABEL, OVERRIDE_REASON_LABEL, php, RECOMMEND_ACTION_LABEL, RESTORED_ACTIVITY_LABEL } from '@whitebank/ui/format';
import type { Activity } from '@whitebank/ui/types';

/**
 * Plain-language text for case activity rows in the case history, so the screen never shows a raw action code.
 */
const LABEL: Record<string, string> = {
  ...RESTORED_ACTIVITY_LABEL,
  APPLICATION_CREATED: 'Created application', INFO_REQUESTED: 'Requested documents from the borrower', DOCUMENTS_RECEIVED: 'Received the borrower documents (simulated upload)', STATEMENTS_ANALYSED: 'Analysed the bank statements (simulated)', RETURNED_TO_REVIEW: 'Returned the case to review', CONSENT_RECORDED: 'Recorded borrower consent', CONSENT_WITHDRAWN: 'Withdrew borrower consent', DRAFT_UPDATED: 'Edited draft', APPLICATION_SUBMITTED: 'Submitted application',
  DECISION_APPROVE: 'auto-approved the application', DECISION_REFER: 'referred to human review', DECISION_DECLINE: 'auto-declined the application',
  DECISION_PENDING_MANUAL_REVIEW: 'Routed to manual review: a service was unavailable', RECOMMENDED: 'Recommended', APPROVED: 'Approved',
  APPROVAL_BLOCKED_AUTHORITY: 'Approval blocked: above authority limit', DECLINED_BY_APPROVER: 'Declined by approver', RETURNED_TO_OFFICER: 'Returned to officer',
  BORROWER_ACCEPTED_AND_SIGNED: 'Borrower accepted and e-signed (simulated)', BOOKING_PREPARED: 'Prepared booking (maker)',
  LOAN_BOOKED: 'Booked loan in core banking (checker)', LOAN_DISBURSED: 'Disbursed', BOOKING_FAILED: 'Booking failed', DISBURSEMENT_FAILED: 'Disbursement failed',
  // No longer written (merge-loan-ops-roles); kept so history rows from before that change still read plainly.
  BOOKING_CONFIRM_REFUSED: 'Tried to confirm the booking: refused',
};

export function activitySummary(a: Activity): string | null {
  const d = a.details as Record<string, unknown>;
  if (a.action === 'INFO_REQUESTED' || a.action === 'DOCUMENTS_RECEIVED') return Array.isArray(d.documents) ? (d.documents as string[]).join(', ') : null;
  if (a.action === 'STATEMENTS_ANALYSED') return `average salary ${php(d.averageMonthlySalaryCentavos as number)}, obligations ${php(d.recurringObligationsCentavos as number)}`;
  if (a.action === 'BORROWER_NOTIFIED') return String(d.channel);
  // F8: the kill switch or automation mode changed where the case went; the reason names the engine's recommendation.
  if (typeof d.routing === 'string') return d.routing;
  if (Array.isArray(d.reasons) && d.reasons.length) return (d.reasons as { code: string; message?: string }[]).map((r) => r.message ?? r.code).join('; ') + (d.score != null ? ` - score ${d.score}` : '');
  if (d.score != null) return `score ${d.score}, grade ${d.grade}`;
  if (a.action === 'RECOMMENDED') return `${labelOf(RECOMMEND_ACTION_LABEL, d.action as string).toLowerCase()} ${d.amountCentavos ? php(d.amountCentavos as number) : ''}${d.isOverride ? ` - override (${labelOf(OVERRIDE_REASON_LABEL, d.overrideReasonCode as string)}): ${d.note}` : ''}`;
  if (a.action === 'BOOKING_CONFIRM_REFUSED') return 'only a loan operations supervisor could confirm at the time';
  if (a.action === 'APPROVAL_BLOCKED_AUTHORITY') return `${php(d.amountCentavos as number)} > limit ${php(d.limitCentavos as number)}`;
  if (d.error) return String(d.error);
  if (d.coreReference) return `${d.coreReference}${d.recoveredExistingCoreLoan ? ' (recovered existing core loan on retry, no duplicate)' : ''}`;
  if (d.externalReference) return String(d.externalReference);
  if (d.note) return String(d.note);
  if (d.envelopeRef) return `${d.envelopeRef}${d.disclosure ? ` - disclosed total payable ${php((d.disclosure as { totalRepayableCentavos: number }).totalRepayableCentavos)}` : ''}`;
  if (Array.isArray(d.consents)) return `${(d.consents as string[]).map((c) => labelOf(CONSENT_LABEL, c)).join(', ')} (${d.termsVersion}, ${labelOf(CONSENT_CHANNEL_LABEL, d.channel as string)})`;
  if (d.termsVersion) return `${d.termsVersion}, ${labelOf(CONSENT_CHANNEL_LABEL, d.channel as string)}`;
  if (Array.isArray(d.checklist)) return `checklist passed: ${(d.checklist as string[]).length} items`;
  return null;
}


/** Sentence-case words for a code with no label yet, so a new action still reads as text. */
const words = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ');

/**
 * What happened, for one activity row. A borrower message is labelled by its kind (F2 document requests).
 */
export function activityLabel(action: string, details: Record<string, unknown> | null | undefined): string {
  const d = details ?? {};
  if (action === 'BORROWER_NOTIFIED') {
    if (d.kind === 'INFO_REQUEST') return 'Sent the document request to the borrower (simulated)';
    return d.kind === 'DECLINE_NOTICE' ? 'Sent the decline notice to the borrower (simulated)' : 'Sent a message to the borrower (simulated)';
  }
  return LABEL[action] ?? words(action);
}
