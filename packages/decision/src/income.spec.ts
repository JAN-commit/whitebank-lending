import { pesos } from '@whitebank/shared';
import { decide } from './engine';
import { payslipMismatch, verifiedIncomeOf } from './income';
import { PL_RS_2 } from './rule-set.pl-rs-2';
import { inputsFor } from './test-inputs';

const codes = (r: ReturnType<typeof decide>) => r.reasons.map((x) => x.code);

/** Spec credit-decision, requirement "Referral for a kept declared income and for secured products" (F3 part). */
describe('referral for a kept declared income', () => {
  it('Declared income kept (F3)', () => {
    // Liza Navarro: declared PHP 85,000, payslip PHP 64,000; the officer kept the declared figure.
    const kept = inputsFor('CUST-008', { applicant: verifiedIncomeOf(pesos(64_000), pesos(64_000)) });
    kept.application.incomeBasis = 'DECLARED';
    const r = decide(kept, PL_RS_2);
    expect(r.outcome).toBe('REFER');
    expect(codes(r)).toEqual(expect.arrayContaining(['RF_DECLARED_INCOME_KEPT', 'RF_INCOME_MISMATCH']));
    // Without the choice the same case has no RF_DECLARED_INCOME_KEPT (the trigger comes from the choice alone).
    expect(codes(decide(inputsFor('CUST-008'), PL_RS_2))).not.toContain('RF_DECLARED_INCOME_KEPT');
  });

  it('affordability uses the declared income when it is kept', () => {
    const verified = inputsFor('CUST-008');
    const kept = inputsFor('CUST-008');
    kept.application.incomeBasis = 'DECLARED';
    // Same obligations and installment: only the income differs, so the kept declared income gives the lower DTI.
    expect(decide(kept, PL_RS_2).dtiPct).toBeLessThan(decide(verified, PL_RS_2).dtiPct);
  });
});

/** Spec credit-decision, requirement "Verified income comes from the payslip scan". */
describe('verified income comes from the payslip scan', () => {
  it('Scan differs from the record', () => {
    expect(verifiedIncomeOf(pesos(64_000), pesos(70_000))).toEqual({ verifiedMonthlyIncomeCentavos: pesos(64_000), verifiedIncomeSource: 'PAYSLIP_SCAN' });
  });

  it('No scan', () => {
    expect(verifiedIncomeOf(undefined, pesos(70_000))).toEqual({ verifiedMonthlyIncomeCentavos: pesos(70_000), verifiedIncomeSource: 'APPLICANT_RECORD' });
    expect(verifiedIncomeOf(null, null)).toEqual({ verifiedMonthlyIncomeCentavos: null });
  });

  it('Payslip read as zero', () => {
    expect(verifiedIncomeOf(0, pesos(70_000))).toEqual({ verifiedMonthlyIncomeCentavos: pesos(70_000), verifiedIncomeSource: 'APPLICANT_RECORD' });
    // A zero read is unreadable: there is no income mismatch to confirm at capture.
    expect(payslipMismatch(0, pesos(85_000), 15)).toBeNull();
    expect(payslipMismatch(null, pesos(85_000), 15)).toBeNull();
  });

  it('flags a payslip gap above the tolerance only', () => {
    expect(payslipMismatch(pesos(64_000), pesos(85_000), 15)).toEqual({ declaredCentavos: pesos(85_000), payslipCentavos: pesos(64_000), gapPermille: 247 });
    expect(payslipMismatch(pesos(78_000), pesos(78_000), 15)).toBeNull();
  });
});
