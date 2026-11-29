'use client';
import Link from 'next/link';
import { CaseList, DEFAULT_COLS, ListToolbar, type Col } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { canOpen } from '@whitebank/ui/can';
import { CLOSED } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { Kpi, PageHeader, Tabs } from '@whitebank/ui/ui';
import { byStage, stageOptions } from '@/lib/list-query';
import { DESC, myQueue, ownerOf, teamQueue } from '@/lib/queues';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

const COLUMNS: Col[] = [...DEFAULT_COLS, { h: 'Owner', cell: (a) => ownerOf(a) }];

export default function QueuesPage() {
  return <Shell crumbs={[{ label: 'My work' }, { label: 'Work queues' }]}><Queues /></Shell>;
}

function Queues() {
  const { user } = useSession();
  const { apps: all } = useApps(); // counts above the list ignore the search
  const view = useListView();
  // The tab lives in the address with the page, so Back from a case reopens the same tab and page (table-paging D5).
  const tab: 'mine' | 'team' = view.query.tab === 'team' ? 'team' : 'mine';
  const setTab = (t: 'mine' | 'team') => view.setTab(t === 'mine' ? null : t);
  if (!user) return null;
  const allMine = all ? myQueue(user, all) : [];
  const allTeam = all ? teamQueue(user, all) : [];
  const list = view.apps ?? [];
  const rows = tab === 'mine' ? myQueue(user, list) : teamQueue(user, list);
  const shown = byStage(rows, view.query.stage);
  const capture = canOpen(user.role, '/applications/new');
  return (
    <>
      <PageHeader icon={<Icon.inbox />} title="Work queues" desc={DESC[user.role]}
        actions={capture && <Link href="/applications/new" className="btn acc">New application</Link>} />
      <div className="kpis">
        <Kpi label="In my queue" value={all ? allMine.length : '-'} />
        <Kpi label="Team queue" value={all ? allTeam.length : '-'} />
        <Kpi label="Past SLA" value={all ? allTeam.filter((a) => a.sla?.state === 'BREACHED').length : '-'} sub="escalated to team lead" />
        <Kpi label="Open applications" value={all ? all.filter((a) => !CLOSED.includes(a.status)).length : '-'} sub="all channels you can see" />
      </div>
      <Tabs items={[['mine', 'My queue', allMine.length], ['team', 'Team queue', allTeam.length]]} value={tab} onChange={setTab} />
      <section className="card" aria-label={tab === 'mine' ? 'My queue' : 'Team queue'}>
        <ListToolbar view={view} stages={stageOptions(rows)} shown={shown.length} total={rows.length} />
        <CaseList rows={shown} columns={COLUMNS} label={tab === 'mine' ? 'My queue' : 'Team queue'} view={view} page={view.query.page} onPage={view.setPage}
          loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty="Queue is clear" emptyHint="New cases show up here as soon as they reach your role." />
      </section>
    </>
  );
}
