/**
 * Money helpers. All amounts are integer centavos. Add-on rates are basis points per month (120 = 1.20%).
 *
 * Interest method: add-on (flat). total interest = principal x monthly rate x tenor, rounded once,
 * half-up, to the centavo. Schedule: every installment gets floor(P/n) principal and floor(I/n) interest;
 * the last installment takes the remainders, so the schedule sums to exactly P and I.
 */

export interface ScheduleRow {
  installmentNo: number;
  dueDate: string; // YYYY-MM-DD
  principalCentavos: number;
  interestCentavos: number;
  totalCentavos: number;
}

function assertCentavos(name: string, v: number) {
  if (!Number.isSafeInteger(v) || v < 0) throw new Error(`${name} must be a non-negative integer (centavos), got ${v}`);
}

/** Integer division rounding half up, for non-negative BigInts. */
function divRoundHalfUp(num: bigint, den: bigint): bigint {
  return (num * 2n + den) / (den * 2n);
}

export function addOnInterest(principalCentavos: number, rateBpMonthly: number, tenorMonths: number): number {
  assertCentavos('principal', principalCentavos);
  if (!Number.isInteger(rateBpMonthly) || rateBpMonthly < 0) throw new Error('rate must be integer basis points');
  if (!Number.isInteger(tenorMonths) || tenorMonths <= 0) throw new Error('tenor must be a positive integer');
  return Number(divRoundHalfUp(BigInt(principalCentavos) * BigInt(rateBpMonthly) * BigInt(tenorMonths), 10_000n));
}

/** Adds months to a YYYY-MM-DD date, clamping to the last day of the target month (Jan 31 + 1 = Feb 28/29). */
export function addMonthsClamped(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetIndex = (m - 1) + months;
  const ty = y + Math.floor(targetIndex / 12);
  const tm = ((targetIndex % 12) + 12) % 12; // 0-based
  const lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  const td = Math.min(d, lastDay);
  return `${ty}-${String(tm + 1).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
}

export function buildSchedule(
  principalCentavos: number,
  rateBpMonthly: number,
  tenorMonths: number,
  startDate: string,
): { totalInterestCentavos: number; rows: ScheduleRow[] } {
  const interest = addOnInterest(principalCentavos, rateBpMonthly, tenorMonths);
  const basePrincipal = Math.floor(principalCentavos / tenorMonths);
  const baseInterest = Math.floor(interest / tenorMonths);
  const rows: ScheduleRow[] = [];
  for (let i = 1; i <= tenorMonths; i++) {
    const last = i === tenorMonths;
    const p = last ? principalCentavos - basePrincipal * (tenorMonths - 1) : basePrincipal;
    const r = last ? interest - baseInterest * (tenorMonths - 1) : baseInterest;
    rows.push({ installmentNo: i, dueDate: addMonthsClamped(startDate, i), principalCentavos: p, interestCentavos: r, totalCentavos: p + r });
  }
  return { totalInterestCentavos: interest, rows };
}

/** Regular installment (every row but the last): floor of principal and of interest per month. Shown as the capture estimate. */
export function regularInstallment(principalCentavos: number, rateBpMonthly: number, tenorMonths: number): number {
  const interest = addOnInterest(principalCentavos, rateBpMonthly, tenorMonths);
  return Math.floor(principalCentavos / tenorMonths) + Math.floor(interest / tenorMonths);
}

/** Largest single installment (the last one carries the remainders). Used for affordability (DTI). */
export function maxInstallment(principalCentavos: number, rateBpMonthly: number, tenorMonths: number): number {
  const interest = addOnInterest(principalCentavos, rateBpMonthly, tenorMonths);
  return (
    principalCentavos - Math.floor(principalCentavos / tenorMonths) * (tenorMonths - 1) +
    (interest - Math.floor(interest / tenorMonths) * (tenorMonths - 1))
  );
}

/**
 * Debt-to-income in tenths of a percent, floored, so comparisons stay exact (375 = 37.5%).
 * (obligations + new installment) / income. Income of zero or less returns MAX_SAFE_INTEGER (always fails a limit).
 * One function for the decision engine and the case screen's "how it was computed" view.
 */
export function dtiPermille(obligationsCentavos: number, installmentCentavos: number, incomeCentavos: number): number {
  if (incomeCentavos <= 0) return Number.MAX_SAFE_INTEGER;
  return Math.floor(((obligationsCentavos + installmentCentavos) * 1000) / incomeCentavos);
}

/** |declared - verified| / declared in tenths of a percent, floored. 0 when income is not verified or declared is 0. */
export function incomeGapPermille(declaredCentavos: number, verifiedCentavos: number | null): number {
  if (verifiedCentavos === null || declaredCentavos === 0) return 0;
  return Math.floor((Math.abs(declaredCentavos - verifiedCentavos) * 1000) / declaredCentavos);
}

/** Rounds an amount down to a whole number of `stepCentavos` (the engine's suggested amount, PHP 1,000 steps). Exact in integers. */
export function roundDownToStep(centavos: number, stepCentavos: number): number {
  if (!Number.isInteger(stepCentavos) || stepCentavos <= 0) throw new Error('stepCentavos must be a positive integer');
  return Math.floor(centavos / stepCentavos) * stepCentavos;
}

export const pesos = (p: number) => p * 100;

export function formatPhp(centavos: number): string {
  const sign = centavos < 0 ? '-' : '';
  const abs = Math.abs(centavos);
  const whole = Math.floor(abs / 100).toLocaleString('en-PH');
  return `${sign}₱${whole}.${String(abs % 100).padStart(2, '0')}`;
}
