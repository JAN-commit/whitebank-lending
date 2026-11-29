import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { confirmSummary, outcomeToast } from './action-text';
import { describeError } from './errors';
import { STATUS_META } from './format';
import type { CaseDetail, Status } from './types';

/** Spec staff-screen-feedback (revamp-ui): what the confirm dialogs and toasts say. Plain words, no raw codes. */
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

describe('outcomeToast', () => {
  it('Scenario "Booking succeeds": the toast says booked and disbursed, with the core reference', () => {
    expect(outcomeToast('confirmBooking', detail('BOOKING_PENDING_CHECK'), { coreReference: 'CORE-000123', replayed: false }))
      .toEqual({ title: 'Loan booked and disbursed', description: 'Core reference CORE-000123' });
  });

  it('a replayed confirm says nothing new was made', () => {
    expect(outcomeToast('retryBooking', detail('BOOKING_FAILED'), { replayed: true }).title).toBe('Already booked');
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
