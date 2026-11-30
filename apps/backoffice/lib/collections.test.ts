import { describe, expect, it } from 'vitest';
import { restructureBookingAmount, writeOffBookingAmount } from './collections';

describe('write-off confirm amount (code review fix)', () => {
  it('first approval books the balance as it is now, not the recommended amount', () => {
    expect(writeOffBookingAmount({ amountCentavos: 4_630_000, bookingKey: null }, { outstandingCentavos: 4_700_000 })).toBe(4_700_000);
  });
  it('a retry after a booking attempt shows the amount already sent to core', () => {
    expect(writeOffBookingAmount({ amountCentavos: 4_630_000, bookingKey: 'WOB-LN-2024-0874-abcd1234' }, { outstandingCentavos: 4_700_000 })).toBe(4_630_000);
  });
});

describe('restructure confirm and limit note amount (code review fix)', () => {
  it('before a booking attempt: the live balance, which the API checks against authority', () => {
    expect(restructureBookingAmount({ outstandingCentavos: 31_240_000, bookingKey: null }, { outstandingCentavos: 32_000_000 })).toBe(32_000_000);
  });
  it('after a booking attempt: the balance already sent to core', () => {
    expect(restructureBookingAmount({ outstandingCentavos: 31_240_000, bookingKey: 'RSB-LN-2024-0791-abcd1234' }, { outstandingCentavos: 32_000_000 })).toBe(31_240_000);
  });
});
