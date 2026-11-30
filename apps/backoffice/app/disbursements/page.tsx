'use client';
import { CaseList, ListToolbar, type Col } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { dateTime, pesos0 } from '@whitebank/ui/format';
import { Kpi, PageHeader, SimTag } from '@whitebank/ui/ui';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

const COLUMNS: Col[] = [
  { h: 'Core loan account', cell: (a) => <span className="mono">{a.booking?.coreReference}</span> },
  { h: 'Amount', num: true, cell: (a) => <span className="money strong">{pesos0(a.booking?.disbursedCentavos)}</span> },
  { h: 'Paid to', cell: (a) => a.booking?.destination ?? '-' },
  { h: 'Released', cell: (a) => <span className="muted">{a.booking?.disbursedAt ? dateTime(a.booking.disbursedAt) : '-'}</span> },
];
const released = (apps: QueueItem[]) => apps.filter((a) => a.status === 'DISBURSED' && a.booking?.coreReference);

export default function DisbursementsPage() {
  return <Shell crumbs={[{ label: 'Closing and booking' }, { label: 'Disbursements' }]}><Disbursements /></Shell>;
}

function Disbursements() {
  const { apps: all } = useApps();
  const view = useListView();
  const every = released(all ?? []);
  const total = every.reduce((s, a) => s + (a.booking?.disbursedCentavos ?? 0), 0);
  const retried = every.filter((a) => (a.booking?.attempts ?? 0) > 1).length;
  const rows = released(view.apps ?? []);
  return (
    <>
      <PageHeader icon={<Icon.send />} title="Disbursements" desc="Loans booked in core and the money released. Each loan is released in one payment to the borrower's account." />
      <div className="kpis k3">
        <Kpi label="Loans released" value={all ? every.length : '-'} sub={`${pesos0(total)} in total`} />
        <Kpi label="Failed and retried" value={all ? retried : '-'} sub="same idempotency key, no duplicates" />
        <Kpi label="Staged disbursement" value="Phase 2" sub="tranche releases (LND-BKG-006)" />
      </div>
      <section className="card" aria-labelledby="rel-h">
        <div className="hd"><h3 id="rel-h">Released loans</h3><span className="tag"><SimTag /> core banking</span></div>
        <ListToolbar view={view} shown={rows.length} total={rows.length} />
        <CaseList rows={rows} columns={COLUMNS} label="Released loans" noun="loans" view={view} page={view.query.page} onPage={view.setPage} loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty="No disbursements yet" emptyHint="Loans appear here once another loan ops user confirms the booking." />
      </section>
    </>
  );
}
