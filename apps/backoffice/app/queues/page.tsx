'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppTable } from '@/components/AppTable';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { ErrorBanner, Kpi, PageHeader, Tabs } from '@whitebank/ui/ui';
import { CLOSED } from '@whitebank/ui/format';
import { DESC, myQueue, ownerOf, teamQueue } from '@/lib/queues';
import { useSession } from '@whitebank/ui/session';
import { useApps } from '@/lib/use-apps';

export default function QueuesPage() {
  return <Shell crumbs={[{ label: 'My work' }, { label: 'Work queues' }]}><Queues /></Shell>;
}

function Queues() {
  const { user } = useSession();
  const { apps, error } = useApps();
  const [tab, setTab] = useState<'mine' | 'team'>('mine');
  if (!user) return null;
  const list = apps ?? [];
  const mine = myQueue(user, list);
  const team = teamQueue(user, list);
  const capture = user.role === 'BRANCH_OFFICER' || user.role === 'LOAN_OFFICER';
  return (
    <>
      <PageHeader icon={<Icon.inbox />} title="Work queues" desc={DESC[user.role]}
        actions={capture && <Link href="/applications/new" className="btn acc">New assisted application</Link>} />
      <div className="kpis">
        <Kpi label="In my queue" value={apps ? mine.length : '-'} />
        <Kpi label="Team queue" value={apps ? team.length : '-'} />
        <Kpi label="Past SLA" value={apps ? team.filter((a) => a.sla?.state === 'BREACHED').length : '-'} sub="escalated to team lead" />
        <Kpi label="Open applications" value={apps ? list.filter((a) => !CLOSED.includes(a.status)).length : '-'} sub="all channels you can see" />
      </div>
      <Tabs items={[['mine', 'My queue', mine.length], ['team', 'Team queue', team.length]]} value={tab} onChange={setTab} />
      <ErrorBanner error={error} />
      <div className="card"><div className="bd np">
        <AppTable rows={tab === 'mine' ? mine : team} loading={!apps && !error} extra={[{ h: 'Owner', cell: (a) => <small>{ownerOf(a)}</small> }]} />
      </div></div>
    </>
  );
}
