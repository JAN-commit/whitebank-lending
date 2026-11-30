import { roundDownToStep } from '@whitebank/shared';
/** Loan-to-value in tenths of a percent, rounded half up (803.6 -> 804 = 80.4%). Integer math only (ADR-001 R2). */
export function ltvPermille(loanCentavos: number, valueCentavos: number): number {
  if (valueCentavos <= 0) throw new Error('appraised value must be positive');
  return Number((BigInt(loanCentavos) * 2000n + BigInt(valueCentavos)) / (BigInt(valueCentavos) * 2n));
}

/**
 * Largest loan, in whole steps, that keeps LTV at or below the limit. Integer math only (ADR-001 R2); the step
 * rounding is the shared `roundDownToStep` in money.ts, so money rounding stays in one place.
 */
export function maxLoanWithinLtv(valueCentavos: number, limitPct: number, stepCentavos: number): number {
  const max = (BigInt(valueCentavos) * BigInt(limitPct)) / 100n; // floor: never above the limit
  return roundDownToStep(Number(max), stepCentavos);
}

/** Credit committee: decided once this many members have voted; simple majority of those votes. */
export const COMMITTEE_QUORUM = 3;

/** Majority at quorum; approve with conditions counts as approve. Null until the quorum is reached. */
export function resolveCommittee(votes: { vote: 'APPROVE' | 'APPROVE_WITH_CONDITIONS' | 'DECLINE'; conditions: string | null }[]) {
  if (votes.length < COMMITTEE_QUORUM) return null;
  const approve = votes.filter((v) => v.vote !== 'DECLINE').length;
  const decline = votes.length - approve;
  const conditions = votes.filter((v) => v.vote === 'APPROVE_WITH_CONDITIONS' && v.conditions).map((v) => v.conditions!.trim());
  return { outcome: approve > decline ? ('APPROVED' as const) : ('DECLINED' as const), approve, decline, conditions: [...new Set(conditions)] };
}
