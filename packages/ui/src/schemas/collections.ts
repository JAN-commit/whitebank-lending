import { z } from 'zod';
import { php } from '../format';
import { pesos, wholeBetween } from './money';
import { textBetween, textUpTo } from './notes';

/*
 * Collections forms on the loan page (PRD F7). Each rule repeats the API check named in its comment
 * (collections.controller DTOs, collections.service, workout.service); the API stays the authority.
 */

export const CALL_OUTCOME_CODES = ['SPOKE_TO_BORROWER', 'NO_ANSWER', 'WRONG_NUMBER', 'REFUSED_TO_PAY'] as const;
/** Same limits as RESTRUCTURE_LIMITS and PROMISE_MAX_DAYS_AHEAD in the API. */
export const RESTRUCTURE_FORM_LIMITS = { minTenorMonths: 3, maxTenorMonths: 36, maxHolidayMonths: 3 } as const;
export const PROMISE_MAX_DAYS = 30;

/** YYYY-MM-DD plus n calendar days, on the date alone (no time zone), as `addDays` in the API. */
export function addIsoDays(isoDate: string, n: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A real calendar date written YYYY-MM-DD (rejects 2026-02-30). */
const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

/** A peso amount above zero and at most `maxCentavos` (with the API message for the cap). */
const pesosUpTo = (maxCentavos: number, capMessage: string) =>
  pesos().refine((c) => c >= 1, 'Enter an amount above zero').refine((c) => c <= maxCentavos, capMessage);

/** Log a call. API: CallDto (outcome one of the four, note at most 1000). */
export const callSchema = z.object({ outcome: z.enum(CALL_OUTCOME_CODES), note: textUpTo(1000) });

/**
 * Promise to pay. API: PromiseDto (amount at least 1 centavo) and collections.service (amount at most the outstanding
 * balance; a real date from the collections "today" to 30 days ahead). `today` is the server's date from the loan detail.
 */
export function promiseSchema(outstandingCentavos: number, today: string) {
  const latest = addIsoDays(today, PROMISE_MAX_DAYS);
  return z.object({
    amount: pesosUpTo(outstandingCentavos, `The promised amount cannot be more than the outstanding balance of ${php(outstandingCentavos)}`),
    date: z.string().refine(isIsoDate, 'Enter the promised payment date as YYYY-MM-DD')
      .refine((v) => !isIsoDate(v) || (v >= today && v <= latest), `The promised date must be between today (${today}) and ${latest}`),
  });
}

/** Borrower's restructuring request (simulated). API: RestructureRequestDto (reason @Length(5, 1000)). */
export const restructureRequestSchema = z.object({ reason: textBetween(5, 1000) });

/** Proposed terms. API: workout.service (tenor 3 to 36, holiday 0 to 3) and ProposeDto (note at most 1000). */
export const proposeSchema = z.object({
  tenor: wholeBetween(RESTRUCTURE_FORM_LIMITS.minTenorMonths, RESTRUCTURE_FORM_LIMITS.maxTenorMonths, `The new remaining tenor must be ${RESTRUCTURE_FORM_LIMITS.minTenorMonths} to ${RESTRUCTURE_FORM_LIMITS.maxTenorMonths} months`),
  holiday: wholeBetween(0, RESTRUCTURE_FORM_LIMITS.maxHolidayMonths, `A payment holiday can be 0 to ${RESTRUCTURE_FORM_LIMITS.maxHolidayMonths} months`),
  note: textUpTo(1000),
});

/** Approve a restructure or a write-off. API: DecisionNoteDto (note at most 1000). */
export const decisionNoteSchema = z.object({ note: textUpTo(1000) });

/** Reject a restructure or a write-off. API: RejectDto (note @Length(5, 1000)). */
export const rejectSchema = z.object({ note: textBetween(5, 1000) });

/** Recommend a write-off. API: WriteOffDto (justification @Length(10, 2000)). */
export const writeOffSchema = z.object({ justification: textBetween(10, 2000) });

/** Recovery after write-off. API: RecoveryDto (amount at least 1 centavo, note at most 1000) and workout.service (cap). */
export function recoverySchema(unrecoveredCentavos: number) {
  return z.object({
    amount: pesosUpTo(unrecoveredCentavos, `The recovery cannot be more than the unrecovered balance of ${php(unrecoveredCentavos)}`),
    note: textUpTo(1000),
  });
}
