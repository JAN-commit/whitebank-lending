import { describe, expect, it } from 'vitest';
import type { Status } from '@whitebank/ui/types';
import { LANDING, myQueue } from './queues';
import type { QueueItem } from './types-list';

/** Presentation only (the API decides): one loan ops queue holds every booking step (merge-loan-ops-roles D6). */
const item = (status: Status) => ({ id: status, status }) as unknown as QueueItem;
const apps = (['APPROVED', 'READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED', 'DISBURSED'] as Status[]).map(item);
const statuses = (role: 'LOAN_OPS') => myQueue({ id: 'u', role } as never, apps).map((a) => a.status);

describe('loan ops work queues', () => {
  it('loan ops: cases to prepare, bookings waiting for a checker, and exceptions to follow up', () => {
    expect(statuses('LOAN_OPS')).toEqual(['READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED']);
  });
});

describe('spec staff-sign-in "Each staff role lands on Home after sign-in" (revamp-ui: every back office role lands on Home)', () => {
  it('Scenario "Approver signs in": Rina Aquino lands on Home', () => {
    expect(LANDING.APPROVER).toBe('/home');
  });

  it('Scenario "Loan operations user signs in": Ella Reyes lands on Home', () => {
    expect(LANDING.LOAN_OPS).toBe('/home');
  });

  it('every back office role lands on Home', () => {
    expect(new Set(Object.values(LANDING))).toEqual(new Set(['/home']));
  });
});
