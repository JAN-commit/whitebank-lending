import { BUREAU_PROFILES, KYC_PROFILES, SEED_APPLICANTS, SEED_PRODUCT } from '@whitebank/fixtures';
import { DecisionInputs } from './types';

/** Builds engine inputs for a seeded applicant, the same way DecisionService does. Test helper. */
export function inputsFor(
  ref: string,
  over: { amount?: number; tenor?: number; bureauDown?: boolean; kycDown?: boolean; kyc?: Partial<NonNullable<DecisionInputs['kyc']>>; asOf?: string; applicant?: Partial<DecisionInputs['applicant']>; product?: Partial<DecisionInputs['product']> } = {},
): DecisionInputs {
  const a = SEED_APPLICANTS.find((x) => x.ref === ref);
  if (!a) throw new Error(`no seed applicant ${ref}`);
  const profile = BUREAU_PROFILES[a.bureauProfileKey];
  return {
    asOfDate: over.asOf ?? '2026-11-28',
    application: { requestedAmountCentavos: over.amount ?? a.demo.amountCentavos, requestedTenorMonths: over.tenor ?? a.demo.tenorMonths },
    product: { code: SEED_PRODUCT.code, minAmountCentavos: SEED_PRODUCT.minAmountCentavos, autoApproveLimitCentavos: SEED_PRODUCT.autoApproveLimitCentavos, ...over.product },
    applicant: {
      birthDate: a.birthDate,
      employmentYears: a.employmentYears,
      declaredMonthlyIncomeCentavos: a.declaredMonthlyIncomeCentavos,
      verifiedMonthlyIncomeCentavos: a.verifiedMonthlyIncomeCentavos,
      monthlyObligationsCentavos: a.monthlyObligationsCentavos,
      existingDefault: a.existingDefault,
      salaryCreditingCustomer: a.salaryCreditingCustomer,
      ...over.applicant,
    },
    kyc: over.kycDown ? null : { provider: 'SIMULATED-KYC-AML', reference: `SIMK-${ref}`, ...(KYC_PROFILES[ref] ?? { identityVerified: false, sanctionsMatch: false }), ...over.kyc },
    kycError: over.kycDown ? 'outage' : null,
    bureau: over.bureauDown ? null : { provider: 'SIMULATED-BUREAU', bureauRef: `SIM-${ref}`, ...profile },
    bureauError: over.bureauDown ? 'outage' : null,
  };
}
