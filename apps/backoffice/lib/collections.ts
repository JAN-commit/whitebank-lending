import { CALL_OUTCOME_CODES } from '@whitebank/ui/schemas/collections';
import type { Tone } from '@whitebank/ui/ui';

/** Shapes returned by /api/collections (PRD F7). Money is integer centavos. */
export type AccountStatus = 'DELINQUENT' | 'RESTRUCTURED' | 'WRITTEN_OFF';
export type RestructureStatus = 'REQUESTED' | 'PROPOSED' | 'BOOKED' | 'REJECTED';
export type WriteOffStatus = 'RECOMMENDED' | 'WRITTEN_OFF' | 'REJECTED';

export interface QueueAccount {
  id: string; loanNo: string; borrowerName: string; productCode: string; principalCentavos: number; outstandingCentavos: number; overdueCentavos: number;
  daysPastDue: number; bucket: string; phoneMasked: string; strategy: string; nextAction: string; status: AccountStatus; feedRef: string; feedAsOf: string;
  lastContact: { summary: string; at: string; byName: string } | null;
  promise: { amountCentavos: number; promisedDate: string; broken: boolean; byName: string } | null;
  callsToday: number; restructureStatus: RestructureStatus | null; writeOffStatus: WriteOffStatus | null;
}
export interface Contact { id: string; channel: string; outcome: string | null; summary: string; note: string | null; byName: string; automated: boolean; contactedAt: string }
export interface PromiseToPay { id: string; amountCentavos: number; promisedDate: string; status: 'OPEN' | 'REPLACED'; byName: string; createdAt: string }
export interface Restructure {
  id: string; status: RestructureStatus; requestReason: string; requestChannel: string; requestedAt: string;
  newTenorMonths: number | null; holidayMonths: number | null; outstandingCentavos: number | null; estInstallmentCentavos: number | null; proposalNote: string | null;
  proposedByName: string | null; proposedAt: string | null; decidedByName: string | null; approverLimitCentavos: number | null; decidedAt: string | null; decisionNote: string | null;
  bookingKey: string | null; coreReference: string | null; newInstallmentCentavos: number | null; firstDueDate: string | null; bookedAt: string | null;
}
export interface WriteOff {
  id: string; status: WriteOffStatus; amountCentavos: number; daysPastDue: number; justification: string; recommendedById: string; recommendedByName: string; recommendedAt: string;
  decidedByName: string | null; approverLimitCentavos: number | null; decidedAt: string | null; decisionNote: string | null; coreReference: string | null; writtenOffAt: string | null;
  bookingKey: string | null;
}

/**
 * The amount an approval books, so the confirm shows what core will write off. The API books the balance as it is at
 * approval, except on a retry after a booking attempt, which keeps the amount already sent to core.
 */
export function writeOffBookingAmount(wo: Pick<WriteOff, 'amountCentavos' | 'bookingKey'>, account: { outstandingCentavos: number }): number {
  return wo.bookingKey ? wo.amountCentavos : account.outstandingCentavos;
}

/** The balance a restructure approval books and checks against authority; same rule as `writeOffBookingAmount`. */
export function restructureBookingAmount(rs: Pick<Restructure, 'outstandingCentavos' | 'bookingKey'>, account: { outstandingCentavos: number }): number {
  return rs.bookingKey && rs.outstandingCentavos != null ? rs.outstandingCentavos : account.outstandingCentavos;
}
export interface RecoveryRow { id: string; amountCentavos: number; receivedOn: string; note: string | null; recordedByName: string; createdAt: string }
export interface CollectionActivity { id: string; actorName: string; actorRole: string; action: string; details: Record<string, unknown>; createdAt: string }
export interface LoanDetail {
  account: QueueAccount;
  contacts: Contact[]; promises: PromiseToPay[]; restructures: Restructure[]; writeOffs: WriteOff[]; recoveries: RecoveryRow[]; activities: CollectionActivity[];
  contactRules: { version: string; label: string; maxCallsPerDay: number; now: string; simulatedAt: string | null; callsToday: number; callBlockedReason: string | null };
  writeOffEligible: boolean;
  replayed?: boolean;
}
export interface Overview {
  asOfDate: string;
  buckets: { bucket: string; accounts: number; overdueCentavos: number; outstandingCentavos: number }[];
  openRestructures: number; pendingWriteOffs: number; brokenPromises: number; restructuredAccounts: number; writtenOffAccounts: number;
  lastFeed: { feedRef: string; asOfDate: string; accountsInFeed: number; newAccounts: number; runAt: string; runByName: string } | null;
}
export type RestructureRow = Restructure & { loanNo: string; borrowerName: string; accountOutstandingCentavos: number };
export interface WriteOffRow { loanNo: string; borrowerName: string; status: AccountStatus; daysPastDue: number; outstandingCentavos: number; writeOff: WriteOff | null; recoveredCentavos: number }

export const PRODUCT_NAME: Record<string, string> = { PL: 'Personal loan', SL: 'Salary loan' };
export const BUCKETS = ['1-30', '31-60', '61-90', '90+'] as const;
export const CALL_OUTCOME_LABEL: Record<(typeof CALL_OUTCOME_CODES)[number], string> = { SPOKE_TO_BORROWER: 'Spoke to borrower', NO_ANSWER: 'No answer', WRONG_NUMBER: 'Wrong number', REFUSED_TO_PAY: 'Refused to pay' };
export const CALL_OUTCOMES: [string, string][] = CALL_OUTCOME_CODES.map((c) => [c, CALL_OUTCOME_LABEL[c]]);

export const dpdTone = (dpd: number): Tone => (dpd > 90 ? 'red' : dpd > 30 ? 'amber' : 'blue');

export const RESTRUCTURE_LABEL: Record<RestructureStatus, [string, Tone]> = {
  REQUESTED: ['Requested by the borrower', 'amber'], PROPOSED: ['Proposed', 'amber'], BOOKED: ['Approved and booked', 'green'], REJECTED: ['Rejected', 'red'],
};
export const WRITE_OFF_LABEL: Record<WriteOffStatus, [string, Tone]> = {
  RECOMMENDED: ['Recommended', 'amber'], WRITTEN_OFF: ['Written off', 'red'], REJECTED: ['Rejected', 'gray'],
};

/** "2026-11-28" -> "28 Nov 2026". */
export function shortDate(iso: string) {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-PH', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
}

/** Today in Manila plus n days, as YYYY-MM-DD (for the promise date picker). */
export function manilaDate(from: Date, plusDays = 0) {
  const d = new Date(from.getTime() + plusDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function restructureTerms(r: Pick<Restructure, 'newTenorMonths' | 'holidayMonths'>) {
  if (!r.newTenorMonths) return '-';
  return `${r.newTenorMonths} months, ${r.holidayMonths ? `${r.holidayMonths}-month holiday` : 'no holiday'}`;
}

/** The demo clock as GET /collections/clock returns it. */
export interface ClockState { now: string; simulatedAt: string | null; demoControls: boolean }

/**
 * Demo clock presets for the loan screen (spec collections "Collections demo clock"): a weekday morning and evening
 * and a Sunday morning, so each fair collection rule can be shown. Dates are Manila calendar dates.
 */
export function clockPresets(realNow: Date): [string, string, string | null][] {
  const today = manilaDate(realNow);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const workday = weekday === 0 ? manilaDate(realNow, 1) : today; // never a Sunday
  const sunday = manilaDate(realNow, (7 - weekday) % 7);
  return [
    ['real', 'Real time', null],
    ['day', `${shortDate(workday)}, 10:00 AM`, `${workday}T10:00:00+08:00`],
    ['night', `${shortDate(workday)}, 9:15 PM`, `${workday}T21:15:00+08:00`],
    ['sunday', `Sunday ${shortDate(sunday)}, 10:00 AM`, `${sunday}T10:00:00+08:00`],
  ];
}
