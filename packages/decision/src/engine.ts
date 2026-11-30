import { amortizingPayment, dtiPermille as dtiPermilleOf, incomeGapPermille, maxInstallment, roundDownToStep } from '@whitebank/shared';
import { DecisionInputs, DecisionResult, Reason, RuleResult, RuleSetConfig, Suggestion } from './types';

/**
 * 1.1.0: sanctions come from the KYC and AML screening, which can be unavailable; identity not verified refers.
 * 1.2.0: optional income basis, verified income source, secured trigger and amortizing pricing (design D3); routing is
 * stored with the record. engine-1.1.0 records replay unchanged because the new inputs are optional.
 */
export const ENGINE_VERSION = 'engine-1.2.0';

export function ageOn(birthDate: string, asOf: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ay, am, ad] = asOf.split('-').map(Number);
  return ay - by - (am < bm || (am === bm && ad < bd) ? 1 : 0);
}

/** Income used for affordability: verified if we have it, else declared; declared when the officer chose to keep it (F3). */
function incomeFor(i: DecisionInputs) {
  if (i.application.incomeBasis === 'DECLARED') return i.applicant.declaredMonthlyIncomeCentavos;
  return i.applicant.verifiedMonthlyIncomeCentavos ?? i.applicant.declaredMonthlyIncomeCentavos;
}

/**
 * DTI in tenths of a percent (integer) to keep comparisons exact. 263 = 26.3%. A secured (amortizing) product uses the
 * amortizing installment at its fixed annual rate (F5, ADR-001 R3a); otherwise the add-on installment at `rateBp`.
 */
function dtiPermille(i: DecisionInputs, amount: number, tenor: number, rateBp: number): number {
  const income = incomeFor(i);
  if (income <= 0) return Number.MAX_SAFE_INTEGER;
  const pricing = i.product.pricing;
  const installment = pricing ? amortizingPayment(amount, pricing.annualRateBp, tenor) : maxInstallment(amount, rateBp, tenor);
  return dtiPermilleOf(i.applicant.monthlyObligationsCentavos, installment, income);
}

const pct = (permille: number) => (permille / 10).toFixed(1);

/**
 * Deterministic credit decision. Order: knockouts -> bureau availability -> scorecard -> bands -> referral triggers.
 * Same inputs + same rule set always give the same result (replay relies on this).
 */
export function decide(inputs: DecisionInputs, rs: RuleSetConfig): DecisionResult {
  const { application: app, applicant: a } = inputs;
  const rules: RuleResult[] = [];
  const reasons: Reason[] = [];
  const dti = dtiPermille(inputs, app.requestedAmountCentavos, app.requestedTenorMonths, rs.affordabilityRateBp);
  const base = {
    engineVersion: ENGINE_VERSION,
    ruleSetVersion: rs.version,
    dtiPct: dti / 10,
  };

  // 1. Knockouts (do not need the bureau, so they still apply during an outage)
  const age = ageOn(a.birthDate, inputs.asOfDate);
  const ageOk = age >= rs.knockouts.minAge && age <= rs.knockouts.maxAge;
  rules.push({ id: 'KO_AGE', name: `Applicant age ${rs.knockouts.minAge}-${rs.knockouts.maxAge}`, status: ageOk ? 'PASS' : 'FAIL', value: `${age} years` });
  if (!ageOk) reasons.push({ code: 'KO_AGE', message: `Applicant age ${age} is outside the allowed ${rs.knockouts.minAge}-${rs.knockouts.maxAge}` });

  // Sanctions come from the KYC and AML screening. If it failed, the rule is not run (never a decline on its own).
  const kyc = inputs.kyc;
  rules.push(kyc
    ? { id: 'KO_SANCTIONS', name: 'No sanctions or watchlist match', status: kyc.sanctionsMatch ? 'FAIL' : 'PASS', value: kyc.sanctionsMatch ? 'Match' : 'Clear' }
    : { id: 'KO_SANCTIONS', name: 'No sanctions or watchlist match', status: 'NOT_RUN', value: inputs.kycError ?? 'unavailable' });
  if (kyc?.sanctionsMatch) reasons.push({ code: 'KO_SANCTIONS', message: 'Applicant matches a sanctions or watchlist entry' });

  rules.push({ id: 'KO_DEFAULT', name: 'No existing default', status: a.existingDefault ? 'FAIL' : 'PASS', value: a.existingDefault ? 'Default on record' : 'None' });
  if (a.existingDefault) reasons.push({ code: 'KO_DEFAULT', message: 'Applicant has an existing loan in default' });

  const dtiKo = dti > rs.knockouts.maxDtiPct * 10;
  rules.push({ id: 'KO_DTI', name: `Debt-to-income at most ${rs.knockouts.maxDtiPct}%`, status: dtiKo ? 'FAIL' : 'PASS', value: `${pct(dti)}%` });
  if (dtiKo) reasons.push({ code: 'KO_DTI', message: `Debt-to-income ${pct(dti)}% is above the ${rs.knockouts.maxDtiPct}% limit` });

  if (reasons.length > 0) {
    return { ...base, outcome: 'DECLINE', score: null, grade: null, rateBpMonthly: null, ruleResults: rules, scoreBreakdown: [], reasons, suggestion: null };
  }

  // 2. Service availability: a screening or bureau outage never declines, it goes to a human (screening listed first)
  const unavailable: Reason[] = [];
  if (!kyc) unavailable.push({ code: 'RF_KYC_UNAVAILABLE', message: `KYC and AML screening unavailable (${inputs.kycError ?? 'unknown'}); routed to manual review` });
  if (!inputs.bureau) {
    rules.push({ id: 'BUREAU', name: 'Credit bureau report available', status: 'NOT_RUN', value: inputs.bureauError ?? 'unavailable' });
    unavailable.push({ code: 'RF_BUREAU_UNAVAILABLE', message: `Credit bureau unavailable (${inputs.bureauError ?? 'unknown'}); routed to manual review` });
  }
  if (!kyc || !inputs.bureau) {
    return {
      ...base, outcome: 'PENDING_MANUAL_REVIEW', score: null, grade: null, rateBpMonthly: null, ruleResults: rules, scoreBreakdown: [],
      reasons: unavailable, suggestion: null,
    };
  }
  const b = inputs.bureau;

  // 3. Scorecard
  const sc = rs.scorecard;
  const breakdown: { factor: string; points: number }[] = [{ factor: 'Base', points: sc.base }];
  breakdown.push({ factor: `Bureau file ${b.fileDepth}`, points: sc.fileDepth[b.fileDepth] });
  breakdown.push({
    factor: `Delinquencies (24m): ${b.delinquencies24m}`,
    points: b.delinquencies24m === 0 ? sc.delinquencies.zero : b.delinquencies24m === 1 ? sc.delinquencies.one : sc.delinquencies.twoPlus,
  });
  breakdown.push({
    factor: `Utilisation: ${b.utilizationPct === null ? 'unknown' : b.utilizationPct + '%'}`,
    points: b.utilizationPct === null ? sc.utilization.unknown : b.utilizationPct < 30 ? sc.utilization.under30 : b.utilizationPct < 60 ? sc.utilization.under60 : sc.utilization.atLeast60,
  });
  breakdown.push({
    factor: `Debt-to-income: ${pct(dti)}%`,
    points: dti < 200 ? sc.dti.under20 : dti < 300 ? sc.dti.under30 : dti < 400 ? sc.dti.under40 : sc.dti.atLeast40,
  });
  breakdown.push({
    factor: `Employment: ${a.employmentYears} years`,
    points: a.employmentYears >= 5 ? sc.employment.atLeast5 : a.employmentYears >= 2 ? sc.employment.atLeast2 : sc.employment.under2,
  });
  breakdown.push({ factor: a.salaryCreditingCustomer ? 'Salary-crediting customer' : 'Not a salary-crediting customer', points: a.salaryCreditingCustomer ? sc.salaryCreditingCustomer : 0 });
  const score = breakdown.reduce((s, f) => s + f.points, 0);
  const grade = score >= rs.grades.A ? 'A' : score >= rs.grades.B ? 'B' : 'C';
  // F5: an amortizing product is priced at its fixed annual rate (in the inputs), not by grade.
  const rateBpMonthly = inputs.product.pricing ? null : rs.rateBpByGrade[grade];
  const scored = { score, grade, rateBpMonthly, scoreBreakdown: breakdown } as const;

  // 4. Low score declines
  if (score < rs.bands.declineBelow) {
    return {
      ...base, ...scored, outcome: 'DECLINE', ruleResults: rules,
      reasons: [{ code: 'DC_LOW_SCORE', message: `Score ${score} is below the minimum ${rs.bands.declineBelow}` }],
      suggestion: null,
    };
  }

  // 5. Referral triggers
  const triggers: Reason[] = [];
  const grey = score < rs.bands.approveMin;
  rules.push({ id: 'RF_GREY_SCORE', name: `Score at least ${rs.bands.approveMin}`, status: grey ? 'REFER' : 'PASS', value: String(score) });
  if (grey) triggers.push({ code: 'RF_GREY_SCORE', message: `Score ${score} is in the referral band (${rs.bands.declineBelow}-${rs.bands.approveMin - 1})` });

  const thin = b.fileDepth !== 'FULL';
  rules.push({ id: 'RF_THIN_FILE', name: 'Bureau file sufficient', status: thin ? 'REFER' : 'PASS', value: `${b.fileDepth}, ${b.tradeLines} trade line(s)` });
  if (thin) triggers.push({ code: 'RF_THIN_FILE', message: b.fileDepth === 'NO_HIT' ? 'No credit bureau record found' : `Thin bureau file: ${b.tradeLines} trade line(s)` });

  const aboveAuto = app.requestedAmountCentavos > inputs.product.autoApproveLimitCentavos;
  rules.push({ id: 'RF_ABOVE_AUTO_LIMIT', name: 'Amount within auto-approval limit', status: aboveAuto ? 'REFER' : 'PASS', value: `limit ${inputs.product.autoApproveLimitCentavos / 100}` });
  if (aboveAuto) triggers.push({ code: 'RF_ABOVE_AUTO_LIMIT', message: 'Requested amount is above the automatic approval limit' });

  rules.push({ id: 'RF_KYC_IDENTITY', name: 'Identity verified (KYC)', status: kyc.identityVerified ? 'PASS' : 'REFER', value: kyc.identityVerified ? 'Verified' : 'Not verified' });
  if (!kyc.identityVerified) triggers.push({ code: 'RF_KYC_IDENTITY', message: 'Identity could not be verified by the KYC screening' });

  // F5: every secured loan that is not declined goes to the credit committee.
  if (inputs.product.secured) {
    rules.push({ id: 'RF_SECURED_COMMITTEE', name: 'Secured loans are decided by the credit committee', status: 'REFER', value: 'secured' });
    triggers.push({ code: 'RF_SECURED_COMMITTEE', message: 'Secured loan: the credit committee decides' });
  }

  const dtiRefer = dti > rs.referral.dtiReferPct * 10;
  rules.push({ id: 'RF_DTI', name: `Debt-to-income at most ${rs.referral.dtiReferPct}% for automatic approval`, status: dtiRefer ? 'REFER' : 'PASS', value: `${pct(dti)}%` });
  if (dtiRefer) triggers.push({ code: 'RF_DTI', message: `Debt-to-income ${pct(dti)}% is above ${rs.referral.dtiReferPct}%` });

  const verified = a.verifiedMonthlyIncomeCentavos;
  const gapPermille = incomeGapPermille(a.declaredMonthlyIncomeCentavos, verified);
  const mismatch = gapPermille > rs.referral.incomeMismatchPct * 10;
  rules.push({ id: 'RF_INCOME_MISMATCH', name: `Declared vs verified income within ${rs.referral.incomeMismatchPct}%`, status: mismatch ? 'REFER' : 'PASS', value: verified === null ? 'not verified' : `${pct(gapPermille)}% gap` });
  if (mismatch) triggers.push({ code: 'RF_INCOME_MISMATCH', message: `Declared and verified income differ by ${pct(gapPermille)}%` });

  // F3: the officer kept a declared income above the verified figure; a person reviews it whatever the tolerance.
  if (app.incomeBasis === 'DECLARED' && verified !== null && a.declaredMonthlyIncomeCentavos > verified) {
    rules.push({ id: 'RF_DECLARED_INCOME_KEPT', name: 'Verified income used for affordability', status: 'REFER', value: 'declared kept' });
    triggers.push({ code: 'RF_DECLARED_INCOME_KEPT', message: 'Officer kept the declared income, which is higher than the verified income' });
  }

  if (triggers.length === 0) {
    return { ...base, ...scored, outcome: 'APPROVE', ruleResults: rules, reasons: [], suggestion: { action: 'APPROVE', amountCentavos: app.requestedAmountCentavos, tenorMonths: app.requestedTenorMonths } };
  }
  return { ...base, ...scored, outcome: 'REFER', ruleResults: rules, reasons: triggers, suggestion: suggest(inputs, rs, thin, rateBpMonthly ?? rs.affordabilityRateBp) };
}

/** What the engine would offer for a referred case. An officer recommendation that differs is an override. */
function suggest(inputs: DecisionInputs, rs: RuleSetConfig, thin: boolean, rateBp: number): Suggestion {
  const { requestedAmountCentavos: req, requestedTenorMonths: tenor } = inputs.application;
  const step = rs.suggestionRoundingCentavos;
  const roundDown = (v: number) => roundDownToStep(v, step);
  let amount = thin && req > rs.thinFileCapCentavos ? roundDown(rs.thinFileCapCentavos) : req;
  // Largest amount that keeps DTI within the referral cap, stepping down in whole rounding units.
  while (amount >= inputs.product.minAmountCentavos && dtiPermille(inputs, amount, tenor, rateBp) > rs.referral.dtiReferPct * 10) {
    amount = roundDown(amount - 1);
  }
  if (amount < inputs.product.minAmountCentavos) return { action: 'DECLINE', amountCentavos: null, tenorMonths: null };
  return { action: amount === req ? 'APPROVE' : 'COUNTER_OFFER', amountCentavos: amount, tenorMonths: tenor };
}
