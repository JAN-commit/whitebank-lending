import { ApplicationStatus } from './application.entity';

export const SLA_VERSION = 'SLA-1';

/**
 * Hours allowed in each working status before the case is overdue (wall-clock hours, not business hours).
 * Shaped by the PRD targets (referred cases decided within one business day) and the prototype's queue timers.
 * Statuses not listed (draft, submitted, declined, disbursed) have no timer.
 */
export const SLA_HOURS: Partial<Record<ApplicationStatus, number>> = {
  PENDING_MANUAL_REVIEW: 4,
  REFERRED: 8,
  RECOMMENDED: 4,
  APPROVED: 24,
  READY_FOR_BOOKING: 8,
  BOOKING_PENDING_CHECK: 2,
  BOOKING_FAILED: 2,
  BOOKED: 2,
};

/** Amber when this many hours or fewer are left. */
export const SLA_WARN_HOURS = 2;

export interface Sla {
  version: string;
  targetHours: number;
  startedAt: string;
  dueAt: string;
  /** Whole hours left, rounded down. Negative = overdue by that many whole hours, at least -1 once past due. */
  hoursLeft: number;
  state: 'OK' | 'WARN' | 'BREACHED';
}

const HOUR = 3_600_000;

export function slaFor(status: ApplicationStatus, startedAt: Date, now: Date): Sla | null {
  const target = SLA_HOURS[status];
  if (target === undefined) return null;
  const due = startedAt.getTime() + target * HOUR;
  const ms = due - now.getTime();
  const hoursLeft = ms >= 0 ? Math.floor(ms / HOUR) : -Math.max(1, Math.floor(-ms / HOUR));
  return {
    version: SLA_VERSION,
    targetHours: target,
    startedAt: startedAt.toISOString(),
    dueAt: new Date(due).toISOString(),
    hoursLeft,
    state: hoursLeft < 0 ? 'BREACHED' : hoursLeft <= SLA_WARN_HOURS ? 'WARN' : 'OK',
  };
}
