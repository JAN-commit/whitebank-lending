import { QuoteResponse } from '@whitebank/contracts';
import { loanDocuments } from './documents';

const base = { ref: 'APP-1001', borrower: 'Test Borrower', bank: 'Kalinaw Bank', firstDue: '2027-01-01' };
const agreement = (q: QuoteResponse) => loanDocuments({ ...base, q }).find((d) => d.kind === 'LOAN_AGREEMENT')!.content;

describe('loanDocuments terms', () => {
  it('personal loan: monthly add-on rate', () => {
    const q: QuoteResponse = {
      principalCentavos: 15_000_000, totalInterestCentavos: 4_320_000, totalRepayableCentavos: 19_320_000,
      regularInstallmentCentavos: 805_000, lastInstallmentCentavos: 805_000, tenorMonths: 24, rateBpMonthly: 120, effectiveRatePctMonthly: 2.1,
    };
    expect(agreement(q)).toContain('₱150,000.00 over 24 months at 1.20% a month (add-on)');
  });

  it('home loan: annual amortizing rate, never "0.00% a month (add-on)"', () => {
    const q: QuoteResponse = {
      principalCentavos: 450_000_000, totalInterestCentavos: 324_078_300, totalRepayableCentavos: 774_078_300,
      regularInstallmentCentavos: 4_300_435, lastInstallmentCentavos: 4_300_435, tenorMonths: 180, rateBpMonthly: 0, annualRateBp: 800, effectiveRatePctMonthly: 0.6667,
    };
    const text = agreement(q);
    expect(text).toContain('over 180 months at 8.00% a year (amortizing)');
    expect(text).not.toContain('add-on');
    expect(text).not.toContain('0.00% a month');
  });
});
