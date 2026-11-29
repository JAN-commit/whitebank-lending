'use client';
import { CaseList, ListToolbar } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { Kpi, PageHeader } from '@whitebank/ui/ui';
import { byStage, stageOptions } from '@/lib/list-query';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

/** Open cases with a timer, least time left first. */
const timed = (apps: QueueItem[]) => apps.filter((a) => a.sla).sort((x, y) => x.sla!.hoursLeft - y.sla!.hoursLeft);

export default function SlaPage() {
  return <Shell crumbs={[{ label: 'My work' }, { label: 'SLA watch' }]}><Sla /></Shell>;
}

function Sla() {
  const { apps: all } = useApps();
  const view = useListView();
  const every = timed(all ?? []);
  const breached = every.filter((a) => a.sla!.state === 'BREACHED').length;
  const warn = every.filter((a) => a.sla!.state === 'WARN').length;
  const rows = timed(view.apps ?? []);
  const shown = byStage(rows, view.query.stage);
  return (
    <>
      <PageHeader icon={<Icon.clock />} title="SLA watch"
        desc="Every open case, least time left first. Targets: review 8h, manual review 4h, approval 4h, borrower offer 24h, booking 8h, booking check and failed bookings 2h (wall-clock hours)." />
      <div className="kpis k3">
        <Kpi label="Breached" value={all ? breached : '-'} sub="escalated to team lead" />
        <Kpi label="Due within 2 hours" value={all ? warn : '-'} sub="amber in queues" />
        <Kpi label="On track" value={all ? every.length - breached - warn : '-'} />
      </div>
      <section className="card" aria-label="Cases with a timer">
        <ListToolbar view={view} stages={stageOptions(rows)} shown={shown.length} total={rows.length} />
        <CaseList rows={shown} label="Cases with a timer" view={view} page={view.query.page} onPage={view.setPage} loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty="No open cases with a timer" emptyHint="Every case is closed or waiting on nobody." />
      </section>
    </>
  );
}
