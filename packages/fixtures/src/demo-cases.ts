/**
 * Demo cases: a planned spread of applications across the lifecycle, so every queue and screen has something to act on
 * after `pnpm --filter @whitebank/api seed -- --reset --demo-cases`. Data only: the runner in `apps/api/src/seed/`
 * drives each case through the real API as the named demo users, so every decision, maker-checker check and case
 * activity row is the same as a hand-made case. Terms and purpose come from each applicant's `demo` in `seed-data.ts`
 * unless a case overrides them.
 */

/** Demo users by the part of the email before @. */
export type DemoUser = 'grace.branch' | 'paolo.tan' | 'andrea.officer' | 'rina.aquino' | 'marco.bautista' | 'ella.reyes' | 'lorna.pineda';

/** Where the runner stops the case. Statuses past APPROVED assume the engine approved it or an approver did. */
export type DemoStage =
  | 'DRAFT' // saved, not submitted
  | 'DECIDED' // submitted, left at whatever the engine decided (declined, referred)
  | 'INFO_REQUESTED' // referred, officer asked the borrower for documents
  | 'RECOMMENDED' // referred, officer recommended, waiting for an approver
  | 'APPROVED' // approved, waiting for the borrower's acceptance and signature
  | 'READY_FOR_BOOKING' // accepted and signed, waiting for loan ops to prepare the booking
  | 'BOOKING_PENDING_CHECK' // prepared, waiting for another loan ops user to confirm (confirm books and disburses)
  | 'BOOKING_FAILED' // confirm tried while core banking was down: a booking exception to retry
  | 'BOOKED' // booked, but the payout failed while the disbursement service was down: retry pays out
  | 'DISBURSED'; // booked and paid out

export interface DemoCase {
  /** Applicant ref from SEED_APPLICANTS. */
  ref: string;
  stage: DemoStage;
  /** Who captures the application. Default: Paolo Tan. */
  createdBy?: DemoUser;
  /** For a referred case that goes on: the officer's recommendation. Default: approve the requested terms. */
  recommend?: { action: 'APPROVE' | 'COUNTER_OFFER'; amountPesos?: number; tenorMonths?: number };
  /** Booking maker. Default: Marco Bautista. */
  maker?: DemoUser;
  /** Booking checker (another loan ops user, never the maker). Default: Ella Reyes. */
  checker?: DemoUser;
  /** One line on what the case is there to show. */
  shows: string;
}

/** Order matters: a customer's closed case comes before their next one (one open application per customer). */
export const DEMO_CASES: DemoCase[] = [
  // Closed: paid out and declined
  { ref: 'CUST-015', stage: 'DISBURSED', checker: 'ella.reyes', shows: 'Paid out: loan account, schedule and payout on the case' },
  { ref: 'CUST-016', stage: 'DISBURSED', checker: 'lorna.pineda', shows: 'Paid out at the 40% debt-to-income line, confirmed by Lorna' },
  { ref: 'CUST-004', stage: 'DECIDED', shows: 'Declined: sanctions match, not scored' },
  { ref: 'CUST-007', stage: 'DECIDED', shows: 'Declined: score below 600' },
  { ref: 'CUST-005', stage: 'DECIDED', shows: 'Declined: age outside 21 to 65' },

  // Ready for the booking and disbursement step
  { ref: 'CUST-001', stage: 'BOOKING_PENDING_CHECK', maker: 'marco.bautista', shows: 'Prepared by Marco: Ella or Lorna confirms, which books and pays out' },
  { ref: 'CUST-010', stage: 'BOOKING_PENDING_CHECK', maker: 'ella.reyes', shows: 'Prepared by Ella: Marco or Lorna confirms, never Ella (maker-checker)' },
  { ref: 'CUST-011', stage: 'READY_FOR_BOOKING', shows: 'Signed: loan ops prepares the booking' },
  { ref: 'CUST-013', stage: 'READY_FOR_BOOKING', shows: 'Signed: loan ops prepares the booking' },
  { ref: 'CUST-014', stage: 'BOOKED', shows: 'Booked, payout failed (disbursement down): retry pays out, no second loan' },
  { ref: 'CUST-002', stage: 'BOOKING_FAILED', recommend: { action: 'COUNTER_OFFER', amountPesos: 120_000, tenorMonths: 36 }, shows: 'F2 counter-offer approved by Rina, booking failed (core down): retry' },

  // Review and approval
  { ref: 'CUST-003', stage: 'APPROVED', shows: 'PHP 500,000 approved by Rina: officer records acceptance and signature' },
  { ref: 'CUST-009', stage: 'RECOMMENDED', shows: 'Recommended: Rina may approve, Miguel is over his PHP 150,000 limit' },
  { ref: 'CUST-012', stage: 'DECIDED', shows: 'Referred: score in the referral band, waiting for officer review' },
  { ref: 'CUST-008', stage: 'INFO_REQUESTED', shows: 'Declared vs verified income: bank statements requested' },

  // Drafts
  { ref: 'CUST-006', stage: 'DRAFT', createdBy: 'grace.branch', shows: 'Draft captured at the branch by Grace' },
  { ref: 'CUST-015', stage: 'DRAFT', createdBy: 'andrea.officer', shows: 'Repeat borrower: a new draft after a paid-out loan' },
];
