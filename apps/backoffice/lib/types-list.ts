import type { Application } from '@whitebank/ui/types';

/** One row of GET /applications: the application plus what the queue screens show. */
export type QueueItem = Application & {
  createdByName: string | null;
  /** The officer's active recommendation (what the approver decides on). */
  recommendation: { action: 'APPROVE' | 'DECLINE' | 'COUNTER_OFFER'; amountCentavos: number | null; tenorMonths: number | null; isOverride: boolean } | null;
  /** F5: committee votes cast on a secured case; null for a personal loan. */
  committeeVotes?: number | null;
  latestDecision: { outcome: string; grade: string | null; score: number | null; reasons: { code: string; message: string }[] } | null;
  booking: {
    bookingKey: string; status: string; attempts: number; lastError: string | null; preparedByName: string | null;
    coreReference: string | null; disbursedCentavos: number | null; destination: string | null; disbursedAt: string | null;
  } | null;
};
