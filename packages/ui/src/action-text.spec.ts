import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { confirmSummary, outcomeSummary } from './action-text';
import { describeError } from './errors';
import { STATUS_META } from './format';
import type { BookingResult, CaseDetail, Status } from './types';

/** Spec staff-screen-feedback (revamp-ui, confirm-over-panel): what the confirm dialogs and result modals say. Plain words, no raw codes. */
const pesos = (n: number) => n * 100;
const detail = (status: Status = 'RECOMMENDED') => ({
  application: {
    id: 'a1', ref: 'APP-1042', status, requestedAmountCentavos: pesos(300_000), requestedTenorMonths: 24,
    approvedAmountCentavos: pesos(300_000), approvedTenorMonths: 24, approvedRateBpMonthly: 150,
    applicant: { fullName: 'Maria Dela Cruz' },
  },
  recommendations: [{ id: 'r1', officerId: 'u-paolo', officerName: 'Paolo Tan', action: 'APPROVE', amountCentavos: pesos(300_000), tenorMonths: 24, active: true }],
  booking: { preparedByName: 'Marco Bautista', preparedById: 'u-marco' },
}) as unknown as CaseDetail;
const rows = (r: [string, string][]) => Object.fromEntries(r);
const noCode = (s: string) => expect(s).not.toMatch(/[A-Z]{2,}_[A-Z]/);

describe('secured case recommendation goes to the credit committee (found in the 1 Dec manual walk)', () => {
  const secured = () => { const d = detail('REFERRED'); return { ...d, application: { ...d.application, product: { secured: true } } } as unknown as CaseDetail; };
  it('confirm names the committee, not one approver', () => {
    const c = confirmSummary('recommend', secured(), { recommend: { action: 'COUNTER_OFFER', amountCentavos: pesos(4_400_000), tenorMonths: 180 } });
    expect(c.title).toBe('Send recommendation to the credit committee?');
    expect(c.consequence).toMatch(/credit committee/);
    expect(c.consequence).not.toMatch(/approver with enough authority/);
  });
  it('result modal names the committee too', () => {
    const o = outcomeSummary('recommend', secured(), { next: { ...secured(), application: { ...secured().application, status: 'RECOMMENDED' } } as CaseDetail });
    expect(o.description).toMatch(/credit committee/);
  });
  it('a personal loan still goes to an approver', () => {
    expect(confirmSummary('recommend', detail('REFERRED')).consequence).toBe('An approver with enough authority decides next.');
  });
});

describe('confirmSummary', () => {
  it('Scenario "Approve shows the summary": applicant, PHP 300,000.00, 24 months and the outcome', () => {
    const c = confirmSummary('approve', detail());
    expect(c.title).toBe('Approve this loan?');
    expect(rows(c.rows)).toMatchObject({ Applicant: 'Maria Dela Cruz', Amount: '₱300,000.00', Tenor: '24 months', Outcome: 'Approved' });
  });

  it('decline is marked dangerous and carries the note', () => {
    const c = confirmSummary('decline', detail(), { note: '  Income not verified ' });
    expect(c.danger).toBe(true);
    expect(rows(c.rows).Note).toBe('Income not verified');
    expect(c.consequence).toMatch(/cannot be undone/);
  });

  it('booking names the amount, tenor and who prepared it, and says it cannot be undone', () => {
    const c = confirmSummary('confirmBooking', detail('BOOKING_PENDING_CHECK'));
    expect(rows(c.rows)).toMatchObject({ Applicant: 'Maria Dela Cruz', Amount: '₱300,000.00', Tenor: '24 months', 'Prepared by': 'Marco Bautista' });
    expect(c.consequence).toMatch(/cannot be undone/);
  });

  it('every action summary is free of raw codes', () => {
    for (const a of ['approve', 'decline', 'return', 'recommend', 'requestInfo', 'recordAcceptance', 'prepareBooking', 'confirmBooking', 'retryBooking', 'retryDecision', 'simulateUpload'] as const) {
      const c = confirmSummary(a, detail(), { recommend: { action: 'COUNTER_OFFER', amountCentavos: pesos(250_000), tenorMonths: 18 }, documents: ['Payslips, last 2 months'] });
      noCode([c.title, c.confirmLabel, c.consequence, ...c.rows.flat()].join(' '));
    }
  });
});

const booked = (replayed = false): BookingResult => ({
  applicationRef: 'APP-1042', status: 'DISBURSED', replayed,
  loanAccount: { id: 'l1', coreReference: 'LN-SIM-1042', principalCentavos: pesos(300_000), totalInterestCentavos: pesos(108_000), tenorMonths: 24, scheduleRows: 24 },
  disbursement: { externalReference: 'DSB-SIM-1042', amountCentavos: pesos(300_000) },
});
const withStatus = (status: Status) => detail(status);

describe('outcomeSummary', () => {
  it('Scenarios "Disbursement shows the result" and "Booking succeeds": booked and disbursed, references, amount released, schedule', () => {
    const o = outcomeSummary('confirmBooking', detail('BOOKING_PENDING_CHECK'), { booking: booked() });
    expect(o.title).toBe('Loan booked and disbursed');
    expect(rows(o.rows)).toEqual({
      Applicant: 'Maria Dela Cruz', Application: 'APP-1042', Now: STATUS_META.DISBURSED.label,
      'Loan account': 'LN-SIM-1042', Disbursement: 'DSB-SIM-1042', 'Amount released': '₱300,000.00', Schedule: '24 installments',
    });
  });

  it('Scenario "Replayed booking says nothing new was created"', () => {
    const o = outcomeSummary('retryBooking', detail('BOOKING_FAILED'), { booking: booked(true) });
    expect(o.title).toBe('Already booked');
    expect(o.description).toMatch(/Nothing new was created/);
    expect(rows(o.rows)['Loan account']).toBe('LN-SIM-1042');
  });

  it('Scenario "Approve shows the result": the frozen amount in PHP, the tenor and the new stage', () => {
    const o = outcomeSummary('approve', detail(), { next: withStatus('APPROVED') });
    expect(o.title).toBe('Loan approved');
    expect(rows(o.rows)).toMatchObject({ Applicant: 'Maria Dela Cruz', Application: 'APP-1042', Now: STATUS_META.APPROVED.label, Amount: '₱300,000.00', Tenor: '24 months' });
  });

  it('every action result names the new stage as a human label, never a raw code', () => {
    for (const a of ['approve', 'decline', 'return', 'recommend', 'requestInfo', 'recordAcceptance', 'prepareBooking', 'retryDecision', 'simulateUpload'] as const) {
      const o = outcomeSummary(a, detail(), { next: withStatus('PENDING_MANUAL_REVIEW') });
      expect(rows(o.rows).Now).toBe('Pending manual review');
      noCode([o.title, o.description ?? '', ...o.rows.flat()].join(' '));
    }
  });

  it('Scenario "Booking fails while core banking is down": the error toast title is "Booking failed", no BOOKING_FAILED', () => {
    const d = describeError(new ApiError(502, 'BOOKING_FAILED', 'Core banking is unavailable. The booking was not created; retry when it is back.', { code: 'BOOKING_FAILED' }));
    expect(d.title).toBe('Booking failed');
    noCode(`${d.title} ${d.message}`);
  });
});

describe('status labels', () => {
  it('Scenario "Manual review status": the badge reads "Pending manual review"', () => {
    expect(STATUS_META.PENDING_MANUAL_REVIEW.label).toBe('Pending manual review');
    for (const m of Object.values(STATUS_META)) noCode(m.label);
  });
});
