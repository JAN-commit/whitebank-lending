'use client';
import { CaseList, COL, ListToolbar, type Col } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { Card, Kv, PageHeader } from '@whitebank/ui/ui';
import { byStage, stageOptions } from '@/lib/list-query';
import { EXCEPTION_STATUSES } from '@/lib/queues';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

const COLUMNS: Col[] = [
  COL.stage,
  { h: 'Error', wide: true, cell: (a) => <span className="cell-note">{a.booking?.lastError ?? '-'}</span> },
  { h: 'Idempotency key', cell: (a) => <span className="mono">{a.booking?.bookingKey}</span> },
  { h: 'Attempts', num: true, cell: (a) => a.booking?.attempts ?? 0 },
];
const exceptions = (apps: QueueItem[]) => apps.filter((a) => EXCEPTION_STATUSES.includes(a.status));

export default function ExceptionsPage() {
  return <Shell crumbs={[{ label: 'Closing and booking' }, { label: 'Booking exceptions' }]}><Exceptions /></Shell>;
}

function Exceptions() {
  const { apps: all } = useApps();
  const view = useListView();
  const every = all ?? [];
  const open = exceptions(every);
  const rows = exceptions(view.apps ?? []);
  const shown = byStage(rows, view.query.stage);
  return (
    <>
      <PageHeader icon={<Icon.alert />} title="Booking exceptions"
        desc="Bookings or payouts that failed in core. Open a case to retry: retries reuse the same idempotency key, so they never create a second account or a second payout." />
      <section className="card" aria-label="Open exceptions">
        <ListToolbar view={view} stages={stageOptions(rows)} shown={shown.length} total={rows.length} />
        <CaseList rows={shown} columns={COLUMNS} label="Open exceptions" noun="exceptions" view={view} page={view.query.page} onPage={view.setPage} loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty="No exceptions" emptyHint="Every booking reconciled with core." />
      </section>
      <div className="section-gap">
        <Card title="Reconciliation">
          <Kv items={[
            ['Bookings sent to core', all ? every.filter((a) => a.booking && a.booking.attempts > 0).length : '-'],
            ['Accounts confirmed by core', all ? every.filter((a) => a.booking?.coreReference).length : '-'],
            ['Open exceptions', all ? open.length : '-'],
          ]} />
        </Card>
      </div>
    </>
  );
}
