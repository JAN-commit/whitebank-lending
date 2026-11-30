import { pesos } from '@whitebank/shared';
import { ltvPermille, maxLoanWithinLtv, resolveCommittee } from './ltv';

describe('loan-to-value', () => {
  it('PRD F5: PHP 4,500,000 on a PHP 5,600,000 appraisal is 80.4%', () => {
    expect(ltvPermille(pesos(4_500_000), pesos(5_600_000))).toBe(804);
  });
  it('rounds half up in tenths of a percent', () => {
    expect(ltvPermille(pesos(800), pesos(1_000))).toBe(800);
    expect(ltvPermille(80_05, 100_00)).toBe(801); // 80.05% -> 80.1%
    expect(ltvPermille(80_04, 100_00)).toBe(800); // 80.04% -> 80.0%
  });
});

describe('largest loan within LTV', () => {
  it('rounds down to whole steps and never exceeds the limit', () => {
    expect(maxLoanWithinLtv(pesos(5_600_000), 80, pesos(100_000))).toBe(pesos(4_400_000)); // exact max 4,480,000
    expect(maxLoanWithinLtv(pesos(5_600_000), 80, 1)).toBe(pesos(4_480_000));
    expect(ltvPermille(maxLoanWithinLtv(pesos(5_600_000), 80, 1), pesos(5_600_000))).toBe(800);
  });
});

describe('credit committee resolution', () => {
  it('waits for quorum, then decides by majority and collects conditions', () => {
    expect(resolveCommittee([{ vote: 'APPROVE', conditions: null }, { vote: 'APPROVE', conditions: null }])).toBeNull();
    expect(resolveCommittee([
      { vote: 'APPROVE_WITH_CONDITIONS', conditions: 'Submit updated title' },
      { vote: 'APPROVE', conditions: null },
      { vote: 'DECLINE', conditions: null },
    ])).toEqual({ outcome: 'APPROVED', approve: 2, decline: 1, conditions: ['Submit updated title'] });
    expect(resolveCommittee([{ vote: 'DECLINE', conditions: null }, { vote: 'DECLINE', conditions: null }, { vote: 'APPROVE', conditions: null }])!.outcome).toBe('DECLINED');
  });
});
