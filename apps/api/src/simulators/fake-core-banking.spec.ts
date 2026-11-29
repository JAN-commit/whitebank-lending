import { effectiveMonthlyRate } from './fake-core-banking';

describe('effective rate (disclosure only)', () => {
  it('is about 2.2% a month for a 1.20% add-on over 24 months', () => {
    expect(effectiveMonthlyRate(15_000_000, Array(24).fill(805_000))).toBeCloseTo(2.1, 0);
  });
  it('equals the nominal rate for a plain amortising schedule', () => {
    // 100,000 at 1% per month over 12 months: payment 8,884.88
    expect(effectiveMonthlyRate(10_000_000, Array(12).fill(888_488))).toBeCloseTo(1, 2);
  });
});
