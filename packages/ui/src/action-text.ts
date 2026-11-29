/**
 * Words for the confirm dialogs and outcome toasts on the case screen (spec staff-screen-feedback). Pure, so every
 * summary and toast is unit tested in action-text.spec.ts. Plain words only: no raw codes.
 */
import type { CaseAction } from './can';
import { php, rateOf, STATUS_META } from './format';
import type { CaseDetail, Status } from './types';

export type Row = [string, string];
export interface Confirm { title: string; confirmLabel: string; rows: Row[]; consequence: string; danger?: boolean }
export interface Outcome { title: string; description?: string }

/** Terms a dialog may need beyond the case itself (a recommendation or note the user is about to send). */
export interface Pending { recommend?: { action: 'APPROVE' | 'COUNTER_OFFER' | 'DECLINE'; amountCentavos: number | null; tenorMonths: number | null }; note?: string; documents?: string[] }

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
        consequence: 'A loan operations supervisor who did not prepare it must confirm it before the loan is booked.' };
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
    default:
      return { title: 'Continue?', confirmLabel: 'Confirm', rows: who(d), consequence: '' };
  }
}

/** The success toast after `action`. `status` is the case status the API returned. */
export function outcomeToast(action: CaseAction, d: CaseDetail, result: { status?: Status; coreReference?: string; replayed?: boolean } = {}): Outcome {
  const name = d.application.applicant.fullName;
  switch (action) {
    case 'approve': return { title: 'Loan approved', description: `${php(d.recommendations.find((r) => r.active)?.amountCentavos)} for ${name}` };
    case 'decline': return { title: 'Application declined', description: name };
    case 'return': return { title: 'Returned to the loan officer', description: name };
    case 'recommend': return { title: 'Recommendation sent', description: 'An approver decides next.' };
    case 'requestInfo': return { title: 'Document request sent', description: name };
    case 'recordAcceptance': return { title: 'Acceptance recorded', description: 'The case is ready for booking.' };
    case 'prepareBooking': return { title: 'Booking prepared', description: 'A supervisor must confirm it.' };
    case 'confirmBooking':
    case 'retryBooking':
      return result.replayed
        ? { title: 'Already booked', description: 'The server returned the loan it already created. Nothing new was made.' }
        : { title: 'Loan booked and disbursed', description: result.coreReference ? `Core reference ${result.coreReference}` : name };
    case 'retryDecision': return { title: 'Decision run again', description: result.status ? `Now: ${STATUS_META[result.status].label}` : undefined };
    case 'simulateUpload': return { title: 'Borrower documents received', description: 'The case is back in review.' };
    default: return { title: 'Done' };
  }
}
