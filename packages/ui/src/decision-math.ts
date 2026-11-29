/**
 * "How it was computed" for the case screen. Recomputes the affordability numbers from a decision record's stored
 * inputs and its rule set parameters, with the same @whitebank/shared functions the decision engine uses, so the
 * screen and the engine cannot drift. The engine's stored dtiPct stays the number of record; `matchesStored` flags
 * any disagreement instead of hiding it.
 */
import { addOnInterest, dtiPermille, incomeGapPermille, maxInstallment } from '@whitebank/shared';

export interface RuleSetParams {
  affordabilityRateBp: number;
  maxDtiPct: number;
  dtiReferPct: number;
  incomeMismatchPct: number;
  rateBpByGrade: Record<string, number>;
}

export interface MathInputs {
  applicant: {
    declaredMonthlyIncomeCentavos: number;
    verifiedMonthlyIncomeCentavos: number | null;
    monthlyObligationsCentavos: number;
  };
  application: { requestedAmountCentavos: number; requestedTenorMonths: number };
  product: { autoApproveLimitCentavos: number };
}

export interface DecisionMath {
  amountCentavos: number;
  tenorMonths: number;
  /** Affordability installment: largest month (the last one carries the remainders), at the rule set's affordability rate. */
  affordability: { rateBp: number; interestCentavos: number; installmentCentavos: number };
  income: { usedCentavos: number; source: 'verified' | 'declared'; declaredCentavos: number; verifiedCentavos: number | null };
  obligationsCentavos: number;
  dti: { permille: number; referPct: number; maxPct: number; matchesStored: boolean };
  incomeGap: { permille: number; limitPct: number; verified: boolean };
  autoLimit: { limitCentavos: number; within: boolean };
  /** Priced installment at the grade's rate; null when the decision was not scored. */
  priced: { grade: string; rateBp: number; interestCentavos: number; totalCentavos: number; installmentCentavos: number } | null;
}

export function decisionMath(
  inputs: MathInputs,
  params: RuleSetParams,
  stored: { dtiPct: number; grade: string | null; rateBpMonthly: number | null },
): DecisionMath {
  const { applicant: a, application: app } = inputs;
  const amount = app.requestedAmountCentavos;
  const tenor = app.requestedTenorMonths;
  const source = a.verifiedMonthlyIncomeCentavos !== null ? 'verified' : 'declared';
  const income = a.verifiedMonthlyIncomeCentavos ?? a.declaredMonthlyIncomeCentavos;
  const affInterest = addOnInterest(amount, params.affordabilityRateBp, tenor);
  const affInstallment = maxInstallment(amount, params.affordabilityRateBp, tenor);
  const permille = dtiPermille(a.monthlyObligationsCentavos, affInstallment, income);
  const priced = stored.grade && stored.rateBpMonthly != null
    ? (() => {
        const interest = addOnInterest(amount, stored.rateBpMonthly, tenor);
        return { grade: stored.grade, rateBp: stored.rateBpMonthly, interestCentavos: interest, totalCentavos: amount + interest,
          installmentCentavos: maxInstallment(amount, stored.rateBpMonthly, tenor) };
      })()
    : null;
  return {
    amountCentavos: amount,
    tenorMonths: tenor,
    affordability: { rateBp: params.affordabilityRateBp, interestCentavos: affInterest, installmentCentavos: affInstallment },
    income: { usedCentavos: income, source, declaredCentavos: a.declaredMonthlyIncomeCentavos, verifiedCentavos: a.verifiedMonthlyIncomeCentavos },
    obligationsCentavos: a.monthlyObligationsCentavos,
    dti: { permille, referPct: params.dtiReferPct, maxPct: params.maxDtiPct, matchesStored: permille / 10 === stored.dtiPct },
    incomeGap: { permille: incomeGapPermille(a.declaredMonthlyIncomeCentavos, a.verifiedMonthlyIncomeCentavos), limitPct: params.incomeMismatchPct, verified: a.verifiedMonthlyIncomeCentavos !== null },
    autoLimit: { limitCentavos: inputs.product.autoApproveLimitCentavos, within: amount <= inputs.product.autoApproveLimitCentavos },
    priced,
  };
}

/** 375 -> "37.5%" (tenths of a percent, as the engine stores it). */
/**
 * Regular (first) installment of an add-on loan, integer centavos, with the same rounding as the booked schedule
 * (ADR-001 R4: the interest comes from addOnInterest in @whitebank/shared, never re-implemented in an app).
 */
export function regularInstallment(principalCentavos: number, rateBpMonthly: number, tenorMonths: number): number {
  return Math.floor(principalCentavos / tenorMonths) + Math.floor(addOnInterest(principalCentavos, rateBpMonthly, tenorMonths) / tenorMonths);
}

export const permillePct = (p: number) => `${(p / 10).toFixed(1)}%`;
