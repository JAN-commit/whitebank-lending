'use client';
import { AppTable } from '@/components/AppTable';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { ErrorBanner, Kpi, PageHeader } from '@whitebank/ui/ui';
import { useApps } from '@/lib/use-apps';

export default function SlaPage() {
  const { apps, error } = useApps();
  const list = (apps ?? []).filter((a) => a.sla).sort((x, y) => x.sla!.hoursLeft - y.sla!.hoursLeft);
  const breached = list.filter((a) => a.sla!.state === 'BREACHED').length;
  const warn = list.filter((a) => a.sla!.state === 'WARN').length;
  return (
    <Shell crumbs={[{ label: 'My work' }, { label: 'SLA watch' }]}>
      <PageHeader icon={<Icon.clock />} title="SLA watch"
        desc="Every open case ordered by time left in its current stage. Targets: review 8h, manual review 4h, approval 4h, borrower offer 24h, booking 8h, booking check and failed bookings 2h (wall-clock hours)." />
      <div className="kpis k3">
        <Kpi label="Breached" value={apps ? breached : '-'} sub="escalated to team lead" />
        <Kpi label="Due within 2 hours" value={apps ? warn : '-'} sub="amber in queues" />
        <Kpi label="On track" value={apps ? list.length - breached - warn : '-'} />
      </div>
      <ErrorBanner error={error} />
      <div className="card"><div className="bd np"><AppTable rows={list} loading={!apps && !error} empty="No open cases with a timer" /></div></div>
    </Shell>
  );
}
