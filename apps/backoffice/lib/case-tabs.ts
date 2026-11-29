/**
 * Which case tabs exist for a status and which one to open (spec case-detail-layout, revamp-ui D11). Pure, so the
 * address rules (unknown or hidden tab opens Overview) are unit tested in case-tabs.test.ts.
 */
import type { Status } from '@whitebank/ui/types';

export type CaseTab = 'overview' | 'decision' | 'documents' | 'booking' | 'history';
export interface TabPlan { open: CaseTab; tabs: [CaseTab, string][] }

const LABEL: Record<CaseTab, string> = { overview: 'Overview', decision: 'Decision', documents: 'Documents', booking: 'Booking', history: 'History' };
/** Booking exists from approval on: the checklist, the booking and the schedule only mean something then. */
const BOOKING_FROM: Status[] = ['APPROVED', 'READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED', 'DISBURSED'];

export function tabFor(param: string | null | undefined, status: Status): TabPlan {
  const shown: CaseTab[] = ['overview', 'decision', 'documents', ...(BOOKING_FROM.includes(status) ? ['booking' as const] : []), 'history'];
  const open = shown.find((t) => t === param) ?? 'overview';
  return { open, tabs: shown.map((t) => [t, LABEL[t]]) };
}
