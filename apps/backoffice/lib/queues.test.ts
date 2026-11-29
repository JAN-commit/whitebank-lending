import { describe, expect, it } from 'vitest';
import type { Status } from '@whitebank/ui/types';
import { LANDING, myQueue } from './queues';
import type { QueueItem } from './types-list';

/** Presentation only (the API decides): loan ops is not shown bookings that only a supervisor can confirm. */
const item = (status: Status) => ({ id: status, status }) as unknown as QueueItem;
const apps = (['APPROVED', 'READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED', 'DISBURSED'] as Status[]).map(item);
const statuses = (role: 'LOAN_OPS' | 'LOAN_OPS_SUPERVISOR') => myQueue({ id: 'u', role } as never, apps).map((a) => a.status);

describe('loan ops work queues', () => {
  it('loan ops: cases to prepare and exceptions to follow up, not bookings awaiting the checker', () => {
    expect(statuses('LOAN_OPS')).toEqual(['READY_FOR_BOOKING', 'BOOKING_FAILED', 'BOOKED']);
  });

  it('supervisor: also the bookings awaiting the checker', () => {
    expect(statuses('LOAN_OPS_SUPERVISOR')).toEqual(['READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED']);
  });
});

describe('spec staff-sign-in "Every role lands on Home after sign-in" (revamp-ui: every back office role lands on Home)', () => {
  it('Scenario "Approver signs in": Rina Aquino lands on Home', () => {
    expect(LANDING.APPROVER).toBe('/home');
  });

  it('Scenario "Loan operations supervisor signs in": Ella Reyes lands on Home', () => {
    expect(LANDING.LOAN_OPS_SUPERVISOR).toBe('/home');
  });

  it('every back office role lands on Home', () => {
    expect(new Set(Object.values(LANDING))).toEqual(new Set(['/home']));
  });
});
