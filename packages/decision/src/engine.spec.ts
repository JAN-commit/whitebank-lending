import { pesos } from '@whitebank/shared';
import { SEED_HOME_LOAN } from '@whitebank/fixtures';
import { HL_RS_1 } from './rule-set.hl-rs-1';
import { ageOn, decide } from './engine';
import { PL_RS_1 } from './rule-set.pl-rs-1';
import { PL_RS_2 } from './rule-set.pl-rs-2';
import { inputsFor } from './test-inputs';

const codes = (r: ReturnType<typeof decide>) => r.reasons.map((x) => x.code).sort();

describe('decision engine PL-RS-2', () => {
  it('F1 Maria Santos: auto-approves with grade A and no reasons', () => {
    const r = decide(inputsFor('CUST-001'), PL_RS_2);
    expect(r.outcome).toBe('APPROVE');
    expect(r.score).toBe(742);
    expect(r.grade).toBe('A');
    expect(r.rateBpMonthly).toBe(120);
    expect(r.reasons).toEqual([]);
    expect(r.ruleSetVersion).toBe('PL-RS-2');
    expect(r.ruleResults.every((x) => x.status === 'PASS')).toBe(true);
  });

  it('F2 Joel Reyes: refers on thin file and grey score, suggests a PHP 100,000 counter-offer', () => {
    const r = decide(inputsFor('CUST-002'), PL_RS_2);
    expect(r.outcome).toBe('REFER');
    expect(r.score).toBe(612);
    expect(r.grade).toBe('C');
    expect(codes(r)).toEqual(['RF_GREY_SCORE', 'RF_THIN_FILE']);
    expect(r.suggestion).toEqual({ action: 'COUNTER_OFFER', amountCentavos: pesos(100_000), tenorMonths: 36 });
  });

  it('refers a good applicant above the auto-approval limit and suggests the full amount', () => {
    const r = decide(inputsFor('CUST-003'), PL_RS_2);
    expect(r.outcome).toBe('REFER');
    expect(codes(r)).toEqual(['RF_ABOVE_AUTO_LIMIT']);
    expect(r.score).toBe(705);
    expect(r.grade).toBe('B');
    expect(r.suggestion).toEqual({ action: 'APPROVE', amountCentavos: pesos(500_000), tenorMonths: 36 });
  });

  it('refers on declared vs verified income mismatch above 15% (Liza Navarro, declared 85,000 vs payslip 64,000)', () => {
    const r = decide(inputsFor('CUST-008'), PL_RS_2);
    expect(r.outcome).toBe('REFER');
    expect(codes(r)).toContain('RF_INCOME_MISMATCH');
    expect(decide(inputsFor('CUST-008', { amount: pesos(150_000) }), PL_RS_2).reasons.map((x) => x.code)).toEqual(['RF_INCOME_MISMATCH']);
  });

  it.each([
    ['CUST-009', 'REFER', 668, 'C'],
    ['CUST-010', 'APPROVE', 721, 'B'],
  ])('prototype persona %s: %s with score %i (%s)', (ref, outcome, score, grade) => {
    const r = decide(inputsFor(ref), PL_RS_2);
    expect(r).toMatchObject({ outcome, score, grade });
  });

  it('PL-RS-1 is unchanged, so decisions made under it still replay the same', () => {
    expect(PL_RS_1.scorecard.base).toBe(442);
    expect(decide(inputsFor('CUST-002'), PL_RS_1).score).toBe(612);
  });

  it.each([
    ['CUST-004', 'KO_SANCTIONS'],
    ['CUST-005', 'KO_AGE'],
    ['CUST-006', 'KO_DEFAULT'],
  ])('%s declines on knockout %s before any score', (ref, code) => {
    const r = decide(inputsFor(ref), PL_RS_2);
    expect(r.outcome).toBe('DECLINE');
    expect(codes(r)).toEqual([code]);
    expect(r.score).toBeNull();
    expect(r.scoreBreakdown).toEqual([]);
  });

  it('declines on knockout KO_DTI before any score (Nico with obligations raised to PHP 21,000, DTI above 50%)', () => {
    const r = decide(inputsFor('CUST-009', { applicant: { monthlyObligationsCentavos: pesos(21_000) } }), PL_RS_2);
    expect(r.outcome).toBe('DECLINE');
    expect(codes(r)).toEqual(['KO_DTI']);
    expect(r.score).toBeNull();
    expect(r.scoreBreakdown).toEqual([]);
  });

  it('declines on existing default', () => {
    const r = decide(inputsFor('CUST-001', { applicant: { existingDefault: true } }), PL_RS_2);
    expect(codes(r)).toEqual(['KO_DEFAULT']);
  });

  it('declines a low score below 600', () => {
    const r = decide(inputsFor('CUST-007'), PL_RS_2);
    expect(r.outcome).toBe('DECLINE');
    expect(r.score).toBe(578);
    expect(codes(r)).toEqual(['DC_LOW_SCORE']);
  });

  it('refers DTI between 40% and 50%, and suggests a smaller amount that fits 40%', () => {
    // Maria with heavy existing obligations: 12,000 -> 25,000 pushes DTI into 40-50%
    const r = decide(inputsFor('CUST-001', { applicant: { monthlyObligationsCentavos: pesos(25_000) } }), PL_RS_2);
    expect(r.outcome).toBe('REFER');
    expect(codes(r)).toContain('RF_DTI');
    expect(r.dtiPct).toBeGreaterThan(40);
    expect(r.dtiPct).toBeLessThanOrEqual(50);
    expect(r.suggestion?.action).toBe('COUNTER_OFFER');
    expect(r.suggestion!.amountCentavos! % pesos(1_000)).toBe(0);
    expect(r.suggestion!.amountCentavos!).toBeLessThan(pesos(150_000));
  });

  it('bureau outage routes to manual review instead of declining', () => {
    const r = decide(inputsFor('CUST-001', { bureauDown: true }), PL_RS_2);
    expect(r.outcome).toBe('PENDING_MANUAL_REVIEW');
    expect(codes(r)).toEqual(['RF_BUREAU_UNAVAILABLE']);
  });

  it('knockouts still decline during a bureau outage', () => {
    const r = decide(inputsFor('CUST-004', { bureauDown: true }), PL_RS_2);
    expect(r.outcome).toBe('DECLINE');
  });

  it('applies age boundaries inclusively (21 and 65 pass)', () => {
    expect(ageOn('2005-11-28', '2026-11-28')).toBe(21);
    expect(ageOn('2005-11-29', '2026-11-28')).toBe(20);
    const at21 = decide(inputsFor('CUST-001', { applicant: { birthDate: '2005-11-28' } }), PL_RS_2);
    const at20 = decide(inputsFor('CUST-001', { applicant: { birthDate: '2005-11-29' } }), PL_RS_2);
    const at65 = decide(inputsFor('CUST-001', { applicant: { birthDate: '1961-11-28' } }), PL_RS_2);
    expect(at21.reasons.map((x) => x.code)).not.toContain('KO_AGE');
    expect(at20.reasons.map((x) => x.code)).toContain('KO_AGE');
    expect(at65.reasons.map((x) => x.code)).not.toContain('KO_AGE');
  });

  it('is deterministic: same inputs give an identical result', () => {
    const i = inputsFor('CUST-002');
    expect(decide(structuredClone(i), PL_RS_2)).toEqual(decide(structuredClone(i), PL_RS_2));
  });

  describe('KYC and AML screening (engine-1.1.0)', () => {
    it('sanctions from the screening decline before the bureau, even during a bureau outage', () => {
      const r = decide(inputsFor('CUST-004', { bureauDown: true }), PL_RS_2);
      expect(r.outcome).toBe('DECLINE');
      expect(codes(r)).toEqual(['KO_SANCTIONS']);
    });

    it('screening unavailable: sanctions NOT_RUN and manual review with RF_KYC_UNAVAILABLE', () => {
      const r = decide(inputsFor('CUST-001', { kycDown: true }), PL_RS_2);
      expect(r.outcome).toBe('PENDING_MANUAL_REVIEW');
      expect(r.reasons.map((x) => x.code)).toEqual(['RF_KYC_UNAVAILABLE']);
      expect(r.ruleResults.find((x) => x.id === 'KO_SANCTIONS')?.status).toBe('NOT_RUN');
    });

    it('a knockout still declines during a screening outage', () => {
      expect(codes(decide(inputsFor('CUST-005', { kycDown: true }), PL_RS_2))).toEqual(['KO_AGE']);
    });

    it('screening and bureau both down: both reasons, screening first', () => {
      const r = decide(inputsFor('CUST-001', { kycDown: true, bureauDown: true }), PL_RS_2);
      expect(r.reasons.map((x) => x.code)).toEqual(['RF_KYC_UNAVAILABLE', 'RF_BUREAU_UNAVAILABLE']);
    });

    it('identity not verified refers (Mark Dela Cruz, screening returns identity not verified)', () => {
      const r = decide(inputsFor('CUST-013', { kyc: { identityVerified: false } }), PL_RS_2);
      expect(r.outcome).toBe('REFER');
      expect(codes(r)).toEqual(['RF_KYC_IDENTITY']);
    });

    it('spec "Identity not verified with a score below 600": the low score declines, not a refer', () => {
      const r = decide(inputsFor('CUST-007', { kyc: { identityVerified: false } }), PL_RS_2);
      expect(r.outcome).toBe('DECLINE');
      expect(codes(r)).toEqual(['DC_LOW_SCORE']);
    });

    it('spec "Several knockouts at once": age and debt-to-income both decline, no score', () => {
      const r = decide(inputsFor('CUST-009', { applicant: { birthDate: '1959-01-01', monthlyObligationsCentavos: pesos(21_000) } }), PL_RS_2);
      expect(codes(r)).toEqual(['KO_AGE', 'KO_DTI']);
      expect(r.score).toBeNull();
    });
  });
});

describe('secured home loan HL-RS-1 (engine-1.2.0, F5)', () => {
  const HL = { code: SEED_HOME_LOAN.code, minAmountCentavos: SEED_HOME_LOAN.minAmountCentavos, autoApproveLimitCentavos: SEED_HOME_LOAN.autoApproveLimitCentavos, secured: true, pricing: { method: 'AMORTIZING' as const, annualRateBp: SEED_HOME_LOAN.annualRateBp } };

  it('spec credit-decision "Secured product always refers (F5)": no knockout and score 700+ still refers with RF_SECURED_COMMITTEE', () => {
    const r = decide(inputsFor('CUST-017', { product: HL }), HL_RS_1);
    expect(r.score).toBeGreaterThanOrEqual(700);
    expect(r.outcome).toBe('REFER');
    expect(codes(r)).toContain('RF_SECURED_COMMITTEE');
    // Carlo Mendoza (prototype): 701 (B); only the authority and committee triggers fire under amortizing affordability.
    expect(r.score).toBe(701);
    expect(r.grade).toBe('B');
    expect(r.reasons.map((x) => x.code)).toEqual(['RF_ABOVE_AUTO_LIMIT', 'RF_SECURED_COMMITTEE']);
    // Priced at the fixed annual rate, not by grade.
    expect(r.rateBpMonthly).toBeNull();
  });

  it('spec credit-decision "Low score still declines a secured product": DC_LOW_SCORE, not a committee referral', () => {
    // Score pushed below 600: thin file, two delinquencies, high utilisation, short employment.
    const i = inputsFor('CUST-017', { product: HL, applicant: { employmentYears: 0 } });
    i.bureau = { ...i.bureau!, fileDepth: 'THIN', tradeLines: 1, delinquencies24m: 2, utilizationPct: 80 };
    const r = decide(i, HL_RS_1);
    expect(r.score).toBeLessThan(600);
    expect(r.outcome).toBe('DECLINE');
    expect(codes(r)).toEqual(['DC_LOW_SCORE']);
  });

  it('uses the amortizing installment for debt-to-income on a secured product', () => {
    const r = decide(inputsFor('CUST-017', { product: HL }), HL_RS_1);
    // (PHP 42,000 obligations + PHP 43,004.35 installment) / PHP 296,000 verified = 28.7%
    expect(r.dtiPct).toBe(28.7);
  });
});
