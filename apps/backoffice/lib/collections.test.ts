import { describe, expect, it } from 'vitest';
import { writeOffBookingAmount } from './collections';

describe('write-off confirm amount (code review fix)', () => {
  it('first approval books the balance as it is now, not the recommended amount', () => {
    expect(writeOffBookingAmount({ amountCentavos: 4_630_000, bookingKey: null }, { outstandingCentavos: 4_700_000 })).toBe(4_700_000);
  });
  it('a retry after a booking attempt shows the amount already sent to core', () => {
    expect(writeOffBookingAmount({ amountCentavos: 4_630_000, bookingKey: 'WOB-LN-2024-0874-abcd1234' }, { outstandingCentavos: 4_700_000 })).toBe(4_630_000);
  });
});
