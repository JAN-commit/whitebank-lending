/**
 * Words for the confirm dialogs and result modals on the case screen (spec staff-screen-feedback). Pure, so every
 * summary is unit tested in action-text.spec.ts. Plain words only: no raw codes.
 */
import type { CaseAction } from './can';
import { php, rateOf, STATUS_META } from './format';
import type { BookingResult, CaseDetail } from './types';

export type Row = [string, string];
export interface Confirm { title: string; confirmLabel: string; rows: Row[]; consequence: string; danger?: boolean }
/** What the result modal shows after a confirmed action: outcome, one line on what happens next, and summary rows. */
export interface Outcome { title: string; description?: string; rows: Row[] }
/** What the API returned: the updated case, or the booking confirm result. */
export interface ActionResult { next?: CaseDetail; booking?: BookingResult }

/** Terms a dialog may need beyond the case itself (a recommendation or note the user is about to send). */
export interface Pending {
  recommend?: { action: 'APPROVE' | 'COUNTER_OFFER' | 'DECLINE'; amountCentavos: number | null; tenorMonths: number | null }; note?: string; documents?: string[];
  /** F5: the property to register, the committee vote with its conditions, the lien reference, the insurance kind. */
  property?: string; vote?: 'APPROVE' | 'APPROVE_WITH_CONDITIONS' | 'DECLINE'; conditions?: string; lienRef?: string; insurance?: 'FIRE' | 'MRI';
}
const VOTE_WORD = { APPROVE: 'Approve', APPROVE_WITH_CONDITIONS: 'Approve with conditions', DECLINE: 'Decline' } as const;
const INSURANCE_WORD = { FIRE: 'Fire insurance', MRI: 'Mortgage redemption insurance' } as const;

const months = (n: number | null | undefined) => (n == null ? '-' : `${n} month${n === 1 ? '' : 's'}`);

/** The applicant and reference rows every summary starts with. */
function who(d: CaseDetail): Row[] {
  return [['Applicant', d.application.applicant.fullName], ['Application', d.application.ref]];
}

/** The confirm dialog for `action`: title, button, summary rows (applicant, amount, outcome) and what will happen. */
export function confirmSummary(action: CaseAction, d: CaseDetail, p: Pending = {}): Confirm {
  const app = d.application;
  const rec = d.recommendations.find((r) => r.active);
  switch (action) {
    case 'approve':
      return { title: 'Approve this loan?', confirmLabel: 'Approve', rows: [...who(d), ['Amount', php(rec?.amountCentavos)], ['Tenor', months(rec?.tenorMonths)], ['Outcome', 'Approved']],
        consequence: 'The amount and tenor are frozen on the application and the case moves to borrower acceptance.' };
    case 'decline':
      return { title: 'Decline this application?', confirmLabel: 'Decline', danger: true, rows: [...who(d), ['Recommended', php(rec?.amountCentavos)], ['Outcome', 'Declined'], ['Note', p.note?.trim() ?? '']],
        consequence: 'The application is closed as declined. This cannot be undone.' };
    case 'return':
      return { title: 'Return to the loan officer?', confirmLabel: 'Return', rows: [...who(d), ['Recommended', php(rec?.amountCentavos)], ['Outcome', 'Back to the loan officer'], ['Note', p.note?.trim() ?? '']],
        consequence: 'The recommendation is set aside and the officer reviews the case again.' };
    case 'recommend': {
      const r = p.recommend;
      const word = r?.action === 'COUNTER_OFFER' ? 'Counter-offer' : r?.action === 'DECLINE' ? 'Decline' : 'Approve';
      const amount = r?.action === 'DECLINE' ? '-' : php(r?.action === 'COUNTER_OFFER' ? r.amountCentavos : app.requestedAmountCentavos);
      const tenor = r?.action === 'DECLINE' ? '-' : months(r?.action === 'COUNTER_OFFER' ? r.tenorMonths : app.requestedTenorMonths);
      // A secured (F5) case goes to the credit committee, not to one approver (spec home-loan-committee).
      if (isSecuredCase(d)) return { title: 'Send recommendation to the credit committee?', confirmLabel: 'Send', rows: [...who(d), ['Recommend', word], ['Amount', amount], ['Tenor', tenor]],
        consequence: COMMITTEE_NEXT };
      return { title: 'Send recommendation to an approver?', confirmLabel: 'Send', rows: [...who(d), ['Recommend', word], ['Amount', amount], ['Tenor', tenor]],
        consequence: 'An approver with enough authority decides next.' };
    }
    case 'requestInfo':
      return { title: 'Send the request to the borrower?', confirmLabel: 'Send request', rows: [...who(d), ['Documents', (p.documents ?? []).join(', ')]],
        consequence: 'The case waits for the borrower and its SLA timer pauses.' };
    case 'recordAcceptance':
      return { title: 'Record acceptance and e-signature?', confirmLabel: 'Record acceptance', rows: [...who(d), ['Amount', php(app.approvedAmountCentavos)], ['Tenor', months(app.approvedTenorMonths)], ['Rate', rateOf(app)]],
        consequence: 'The borrower accepted the offer and signed. The case moves to booking.' };
    case 'prepareBooking':
      return { title: 'Prepare the booking?', confirmLabel: 'Prepare booking', rows: [...who(d), ['Amount', php(app.approvedAmountCentavos)], ['Tenor', months(app.approvedTenorMonths)], ['Rate', rateOf(app)]],
        consequence: 'Another loan operations user who did not prepare it must confirm it before the loan is booked.' };
    case 'confirmBooking':
    case 'retryBooking':
      return { title: action === 'retryBooking' ? 'Retry booking and disbursement?' : 'Book and disburse this loan?', confirmLabel: action === 'retryBooking' ? 'Retry' : 'Book and disburse',
        rows: [...who(d), ['Amount', php(app.approvedAmountCentavos)], ['Tenor', months(app.approvedTenorMonths)], ['Rate', rateOf(app)], ['Prepared by', d.booking?.preparedByName ?? '-']],
        consequence: 'This creates the loan account, repayment schedule and disbursement. It cannot be undone.' };
    case 'retryDecision':
      return { title: 'Run the credit decision again?', confirmLabel: 'Retry decision', rows: [...who(d), ['Requested', php(app.requestedAmountCentavos)]],
        consequence: 'Calls the simulated screening and bureau again. If either is still down the case stays in manual review; nothing is declined.' };
    case 'simulateUpload':
      return { title: 'Simulate the borrower upload?', confirmLabel: 'Simulate upload', rows: who(d),
        consequence: 'Stands in for the borrower uploading the requested documents; the statements are analysed and the case returns to review.' };
    case 'registerCollateral':
      return { title: 'Register this collateral?', confirmLabel: 'Register collateral', rows: [...who(d), ['Property', p.property ?? '-']],
        consequence: 'The property is recorded on the case. Order its appraisal next.' };
    case 'orderAppraisal':
      return { title: 'Order the appraisal?', confirmLabel: 'Order appraisal', rows: [...who(d), ['Property', d.collateral?.description ?? '-'], ['Requested', php(app.requestedAmountCentavos)]],
        consequence: 'Asks the simulated appraiser for the property value and records the loan-to-value.' };
    case 'committeeVote': {
      const rows: Row[] = [...who(d), ['Recommended', `${php(rec?.amountCentavos)} over ${months(rec?.tenorMonths)}`], ['Your vote', p.vote ? VOTE_WORD[p.vote] : '-']];
      if (p.vote === 'APPROVE_WITH_CONDITIONS') rows.push(['Conditions', p.conditions?.trim() ?? '']);
      return { title: 'Cast your committee vote?', confirmLabel: 'Cast vote', danger: p.vote === 'DECLINE', rows,
        consequence: 'One vote per member and it cannot be changed. At three votes the majority decides.' };
    }
    case 'recordLien':
      return { title: 'Record the lien registration?', confirmLabel: 'Record lien', rows: [...who(d), ['Lien reference', p.lienRef?.trim() ?? '-']],
        consequence: 'The mortgage lien is recorded as registered. It is needed before booking.' };
    case 'recordInsurance':
      return { title: 'Record the insurance?', confirmLabel: 'Record insurance', rows: [...who(d), ['Insurance', p.insurance ? INSURANCE_WORD[p.insurance] : '-']],
        consequence: 'The policy is recorded as assigned to the bank. Fire and mortgage redemption insurance are needed before booking.' };
    case 'conditionsMet':
      return { title: 'Mark the committee conditions met?', confirmLabel: 'Mark conditions met', rows: [...who(d), ['Conditions', d.application.committeeResolution?.conditions.join('; ') || 'None set'], ['Note', p.note?.trim() ?? '']],
        consequence: 'Recorded for the pre-booking checklist. It cannot be undone.' };
    default:
      return { title: 'Continue?', confirmLabel: 'Confirm', rows: who(d), consequence: '' };
  }
}

const OUTCOME: Partial<Record<CaseAction, Omit<Outcome, 'rows'>>> = {
  approve: { title: 'Loan approved', description: 'The amount and tenor are frozen. The borrower accepts the offer next.' },
  decline: { title: 'Application declined', description: 'The case is closed.' },
  return: { title: 'Returned to the loan officer', description: 'The loan officer reviews it and recommends again.' },
  recommend: { title: 'Recommendation sent', description: 'An approver with enough authority decides next.' },
  requestInfo: { title: 'Document request sent', description: 'The case waits for the borrower and its SLA timer pauses.' },
  recordAcceptance: { title: 'Acceptance recorded', description: 'The case is ready for booking.' },
  prepareBooking: { title: 'Booking prepared', description: 'Another loan operations user who did not prepare it must confirm it.' },
  confirmBooking: { title: 'Loan booked and disbursed', description: 'The loan account, repayment schedule and disbursement were created.' },
  retryBooking: { title: 'Loan booked and disbursed', description: 'The loan account, repayment schedule and disbursement were created.' },
  retryDecision: { title: 'Decision run again', description: 'The decision used the latest screening and bureau results.' },
  simulateUpload: { title: 'Borrower documents received', description: 'The case is back in review.' },
  registerCollateral: { title: 'Collateral registered', description: 'Order the appraisal next.' },
  orderAppraisal: { title: 'Appraisal received', description: 'The value and the loan-to-value are on the case.' },
  committeeVote: { title: 'Vote recorded', description: 'At three votes the majority decides.' },
  recordLien: { title: 'Lien recorded', description: 'Shown on the pre-booking checklist.' },
  recordInsurance: { title: 'Insurance recorded', description: 'Shown on the pre-booking checklist.' },
  conditionsMet: { title: 'Committee conditions met', description: 'Shown on the pre-booking checklist.' },
};

/** Booking rows: what core banking and the disbursement service created. */
function bookingRows(b: BookingResult): Row[] {
  const n = b.loanAccount.scheduleRows;
  return [
    ['Loan account', b.loanAccount.coreReference],
    ['Disbursement', b.disbursement?.externalReference ?? 'Pending'],
    ['Amount released', b.disbursement ? php(b.disbursement.amountCentavos) : '-'],
    ['Schedule', `${n} installment${n === 1 ? '' : 's'}`],
  ];
}

/**
 * The result modal after `action` succeeds (spec staff-screen-feedback "Result modal after a confirmed case action").
 * Rows start with the applicant, the application and the new stage as a human label; approve adds the frozen amount
 * and tenor; booking adds the loan account, disbursement, amount released and schedule. A replayed booking says so.
 */
export function outcomeSummary(action: CaseAction, d: CaseDetail, result: ActionResult = {}): Outcome {
  const status = result.booking?.status ?? result.next?.application.status;
  const rows: Row[] = [...who(d), ['Now', status ? STATUS_META[status].label : '-']];
  const app = result.next?.application;
  if (action === 'approve' && app) rows.push(['Amount', php(app.approvedAmountCentavos)], ['Tenor', months(app.approvedTenorMonths)]);
  if (result.booking) rows.push(...bookingRows(result.booking));
  if (result.booking?.replayed) return { title: 'Already booked', description: 'The server returned the loan it already created. Nothing new was created.', rows };
  if (action === 'recommend' && isSecuredCase(d)) return { title: 'Recommendation sent', description: COMMITTEE_NEXT, rows };
  return { ...(OUTCOME[action] ?? { title: 'Done' }), rows };
}

const COMMITTEE_NEXT = 'The credit committee decides next: three approvers vote and the majority decides.';

/** A secured (F5) case carries its collateral, which is registered before any recommendation. */
function isSecuredCase(d: CaseDetail): boolean {
  return !!(d.collateral || d.committee);
}
