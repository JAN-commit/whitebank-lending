'use client';
import { CaseList, COL, type Col } from '@/components/CaseList';
import { SEARCH_MAX } from '@/lib/list-query';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { pesos0 } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { Kpi, PageHeader, SearchInput } from '@whitebank/ui/ui';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

const approved: Col = { h: 'Approved', num: true, cell: (a) => <span className="money strong">{pesos0(a.approvedAmountCentavos)}</span> };
const READY: Col[] = [COL.product, approved, COL.sla];
const PENDING: Col[] = [
  approved,
  { h: 'Maker', cell: (a) => a.booking?.preparedByName ?? '-' },
  { h: 'Booking key', cell: (a) => <span className="mono">{a.booking?.bookingKey.slice(0, 13)}</span> },
  COL.sla,
];
const has = (s: QueueItem['status']) => (apps: QueueItem[]) => apps.filter((a) => a.status === s);
const readyOf = has('READY_FOR_BOOKING');
const pendingOf = has('BOOKING_PENDING_CHECK');

export default function BookingPage() {
  return <Shell crumbs={[{ label: 'Closing and booking' }, { label: 'Booking' }]}><Booking /></Shell>;
}

function Booking() {
  const { user } = useSession();
  const { apps: all } = useApps();
  const view = useListView();
  const list = all ?? [];
  const mineToCheck = pendingOf(list).filter((a) => a.booking?.preparedByName !== user?.name);
  const ready = readyOf(view.apps ?? []);
  const pending = pendingOf(view.apps ?? []);
  const state = { loading: !view.apps && !view.error, error: view.error, onRetry: view.reload, view };
  return (
    <>
      <PageHeader icon={<Icon.book />} title="Booking"
        desc="Approved and signed loans ready to be created in core banking. Open a case to run its checklist and prepare the booking; a second loan operations user who did not prepare it confirms."
        actions={<div className="ph-search"><SearchInput value={view.text} onChange={view.setText} label="Search bookings" placeholder="Search by name or application number" maxLength={SEARCH_MAX} busy={view.searching} /></div>} />
      <div className="kpis">
        <Kpi label="Ready to book" value={all ? readyOf(list).length : '-'} />
        <Kpi label="Waiting for checker" value={all ? pendingOf(list).length : '-'} sub={all ? `${mineToCheck.length} you can check` : undefined} />
        <Kpi label="Disbursed" value={all ? has('DISBURSED')(list).length : '-'} sub="all time" />
        <Kpi label="Exceptions" value={all ? list.filter((a) => a.status === 'BOOKING_FAILED' || a.status === 'BOOKED').length : '-'} sub="safe to retry" />
      </div>
      <div className="split">
        <section className="card" aria-labelledby="ready-h">
          <div className="hd"><h3 id="ready-h">Ready to book</h3><span className="tag">Maker prepares</span></div>
          <CaseList rows={ready} columns={READY} label="Ready to book" noun="bookings" empty="Nothing ready to book" emptyHint="Loans appear here once the borrower signs the offer." {...state} />
        </section>
        <section className="card" aria-labelledby="pending-h">
          <div className="hd"><h3 id="pending-h">Waiting for checker</h3><span className="tag">Another loan ops user confirms</span></div>
          <CaseList rows={pending} columns={PENDING} label="Waiting for checker" noun="bookings" empty="No bookings waiting for a checker" {...state} />
        </section>
      </div>
    </>
  );
}
