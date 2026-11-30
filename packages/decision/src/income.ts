import { incomeGapPermille } from '@whitebank/shared';
import type { VerifiedIncomeSource } from './types';

/**
 * F3 (spec credit-decision "Verified income comes from the payslip scan"): the verified income is the payslip scan when
 * it read an income above zero, otherwise the applicant record. A scan of zero or null counts as unreadable. With no
 * income on either side there is no source (the engine then uses the declared income).
 */
export function verifiedIncomeOf(scannedCentavos: number | null | undefined, recordCentavos: number | null): {
  verifiedMonthlyIncomeCentavos: number | null;
  verifiedIncomeSource?: VerifiedIncomeSource;
} {
  if (typeof scannedCentavos === 'number' && scannedCentavos > 0) return { verifiedMonthlyIncomeCentavos: scannedCentavos, verifiedIncomeSource: 'PAYSLIP_SCAN' };
  if (recordCentavos !== null) return { verifiedMonthlyIncomeCentavos: recordCentavos, verifiedIncomeSource: 'APPLICANT_RECORD' };
  return { verifiedMonthlyIncomeCentavos: null };
}

/**
 * F3 (spec branch-assisted-capture "Income mismatch must be confirmed before submit"): the payslip income differs from
 * the declared income by more than the rule set tolerance. Same gap formula as the engine's RF_INCOME_MISMATCH. A scan
 * with no income above zero is unreadable, so there is nothing to confirm (null).
 */
export function payslipMismatch(scannedCentavos: number | null | undefined, declaredCentavos: number, tolerancePct: number) {
  if (typeof scannedCentavos !== 'number' || scannedCentavos <= 0 || declaredCentavos <= 0) return null;
  const gapPermille = incomeGapPermille(declaredCentavos, scannedCentavos);
  return gapPermille > tolerancePct * 10 ? { declaredCentavos, payslipCentavos: scannedCentavos, gapPermille } : null;
}
