/**
 * Collections figures. Money is integer centavos; nothing here uses floating point for amounts.
 */

/** Days-past-due buckets (PRD LND-CLX-001). Configured here, in one place. */
export const DPD_BUCKETS = [
  { label: '1-30', min: 1, max: 30 },
  { label: '31-60', min: 31, max: 60 },
  { label: '61-90', min: 61, max: 90 },
  { label: '90+', min: 91, max: Number.MAX_SAFE_INTEGER },
] as const;
export type DpdBucket = (typeof DPD_BUCKETS)[number]['label'] | 'Current';

export function bucketOf(daysPastDue: number): DpdBucket {
  if (!Number.isInteger(daysPastDue) || daysPastDue < 0) throw new Error(`days past due must be a non-negative integer, got ${daysPastDue}`);
  return DPD_BUCKETS.find((b) => daysPastDue >= b.min && daysPastDue <= b.max)?.label ?? 'Current';
}

/** Write-off can be recommended only once the account is in the last bucket (more than 90 days past due). */
export const WRITE_OFF_MIN_DPD = 91;

/**
 * Restructured installments: the outstanding balance re-spread over the new tenor with no new interest. Every
 * installment is floor(outstanding / tenor); the last one takes the remainder, so the schedule sums exactly to the
 * outstanding balance (the same remainder rule as the booking schedule in @whitebank/shared money.ts). No rounding is needed.
 */
export function restructureInstallments(outstandingCentavos: number, tenorMonths: number): { regularCentavos: number; lastCentavos: number } {
  if (!Number.isSafeInteger(outstandingCentavos) || outstandingCentavos <= 0) throw new Error(`outstanding must be a positive integer (centavos), got ${outstandingCentavos}`);
  if (!Number.isInteger(tenorMonths) || tenorMonths <= 0) throw new Error('tenor must be a positive integer');
  const regular = Math.floor(outstandingCentavos / tenorMonths);
  return { regularCentavos: regular, lastCentavos: outstandingCentavos - regular * (tenorMonths - 1) };
}

/** Limits on proposed restructured terms. */
export const RESTRUCTURE_LIMITS = { minTenorMonths: 3, maxTenorMonths: 36, maxHolidayMonths: 3 } as const;

/** YYYY-MM-DD plus n calendar days (n may be negative). */
export function addDays(isoDate: string, n: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
