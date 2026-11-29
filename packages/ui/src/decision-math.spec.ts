import { describe, expect, it } from 'vitest';
import { buildSchedule } from '@whitebank/shared';
import { decisionMath, permillePct, regularInstallment, type MathInputs, type RuleSetParams } from './decision-math';

const PARAMS: RuleSetParams = { affordabilityRateBp: 160, maxDtiPct: 50, dtiReferPct: 40, incomeMismatchPct: 15, rateBpByGrade: { A: 120, B: 140, C: 160 } };
const maria = (amountCentavos: number): MathInputs => ({
  applicant: { declaredMonthlyIncomeCentavos: 7_800_000, verifiedMonthlyIncomeCentavos: 7_800_000, monthlyObligationsCentavos: 1_200_000 },
  application: { requestedAmountCentavos: amountCentavos, requestedTenorMonths: 24 },
  product: { autoApproveLimitCentavos: 30_000_000 },
});

/** The screen recomputes what the engine stored; these numbers match the stored decision record for Maria, PHP 300,000 / 24. */
describe('decisionMath', () => {
  it('shows the affordability installment, debt-to-income and price', () => {
    const m = decisionMath(maria(30_000_000), PARAMS, { dtiPct: 37.5, grade: 'B', rateBpMonthly: 140 });
    expect(m.affordability).toEqual({ rateBp: 160, interestCentavos: 11_520_000, installmentCentavos: 1_730_000 });
    expect(m.income).toMatchObject({ usedCentavos: 7_800_000, source: 'verified' });
    expect(m.dti).toEqual({ permille: 375, referPct: 40, maxPct: 50, matchesStored: true });
    expect(m.autoLimit).toEqual({ limitCentavos: 30_000_000, within: true });
    expect(m.priced).toEqual({ grade: 'B', rateBp: 140, interestCentavos: 10_080_000, totalCentavos: 40_080_000, installmentCentavos: 1_670_000 });
    expect(permillePct(m.dti.permille)).toBe('37.5%');
  });

  it('falls back to declared income and has no price when not scored', () => {
    const inputs = maria(30_000_000);
    inputs.applicant.verifiedMonthlyIncomeCentavos = null;
    const m = decisionMath(inputs, PARAMS, { dtiPct: 37.5, grade: null, rateBpMonthly: null });
    expect(m.income.source).toBe('declared');
    expect(m.incomeGap).toEqual({ permille: 0, limitPct: 15, verified: false });
    expect(m.priced).toBeNull();
  });

  it('flags a recomputed debt-to-income that differs from the stored one', () => {
    expect(decisionMath(maria(30_000_000), PARAMS, { dtiPct: 26.8, grade: 'B', rateBpMonthly: 140 }).dti.matchesStored).toBe(false);
  });
});

describe('regularInstallment (capture form estimate)', () => {
  it('equals the first row of the booked schedule, remainders included (ADR-001 R4)', () => {
    for (const [principal, rate, tenor] of [[15_000_000, 120, 24], [10_000_033, 160, 7], [40_000_000, 160, 36]] as const) {
      expect(regularInstallment(principal, rate, tenor)).toBe(buildSchedule(principal, rate, tenor, '2026-11-29').rows[0].totalCentavos);
    }
  });
});
