import { ApiError } from '@whitebank/ui/api';

/** F3: the documents the simulated document reader scans on a draft. */
export type ScanDocument = 'GOVERNMENT_ID' | 'PAYSLIP';

/**
 * Income mismatch tolerance of the active personal loan rule set (PL-RS-2, 15%). Display only: the API checks the
 * mismatch against the pinned rule set on every income choice and on submit, and refuses a submit without a choice.
 */
export const INCOME_MISMATCH_PCT = 15;

/**
 * The payslip gap the screen shows (same formula as the API and the engine: the gap as a share of the declared income,
 * in tenths of a percent, rounded down). Null when the payslip has no income above zero (unreadable: nothing to confirm).
 */
export function payslipGap(payslipCentavos: number | null | undefined, declaredCentavos: number, tolerancePct = INCOME_MISMATCH_PCT) {
  if (typeof payslipCentavos !== 'number' || payslipCentavos <= 0 || declaredCentavos <= 0) return null;
  const gapPermille = Math.floor((Math.abs(declaredCentavos - payslipCentavos) * 1000) / declaredCentavos);
  return { payslipCentavos, gapPermille, mismatch: gapPermille > tolerancePct * 10 };
}

/**
 * Spec branch-assisted-capture "OCR unavailable on screen": a plain message, no code, for a document reader outage or
 * timeout. Null for any other error (the form shows it as usual).
 */
export function scanFailureText(e: unknown): string | null {
  if (e instanceof ApiError && e.code === 'EXTERNAL_SERVICE_UNAVAILABLE') {
    return 'The document reader is unavailable right now. Try again in a moment. Nothing was changed on the draft.';
  }
  return null;
}
