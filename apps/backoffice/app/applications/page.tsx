'use client';
import Link from 'next/link';
import { CaseList, COL, ListToolbar, type Col } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { canOpen } from '@whitebank/ui/can';
import { CLOSED } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { Badge, PageHeader, Tabs } from '@whitebank/ui/ui';
import { byStage, stageOptions } from '@/lib/list-query';
import type { QueueItem } from '@/lib/types-list';
import { useListView } from '@/lib/use-list-view';

/** Outcome column: what the decision engine decided (prototype: Auto-approve, Refer, Auto-decline, Not decided). */
function Outcome({ a }: { a: QueueItem }) {
  switch (a.latestDecision?.outcome) {
    case 'APPROVE': return <Badge tone="green">Auto-approve</Badge>;
    case 'REFER': return <Badge tone="amber">Refer</Badge>;
    case 'DECLINE': return <Badge tone="red">Auto-decline</Badge>;
    case 'PENDING_MANUAL_REVIEW': return <Badge tone="amber">Manual review</Badge>;
    default: return <Badge>Not decided</Badge>;
  }
}

const COLUMNS: Col[] = [COL.product, COL.amount, COL.stage, COL.reason, COL.grade, COL.sla, { h: 'Outcome', cell: (a) => <Outcome a={a} /> }];
type Tab = 'open' | 'closed' | 'all';
const TABS: Tab[] = ['open', 'closed', 'all'];

export default function ApplicationsPage() {
  return <Shell crumbs={[{ label: 'Applications' }, { label: 'All applications' }]}><Applications /></Shell>;
}

function Applications() {
  const { user } = useSession();
  const view = useListView();
  // The tab lives in the address with the page, so Back from a case reopens the same tab and page (table-paging D5).
  const tab: Tab = TABS.includes(view.query.tab as Tab) ? view.query.tab as Tab : 'open';
  const setTab = (t: Tab) => view.setTab(t === 'open' ? null : t);
  const list = view.apps ?? [];
  const byTab: Record<Tab, QueueItem[]> = { open: list.filter((a) => !CLOSED.includes(a.status)), closed: list.filter((a) => CLOSED.includes(a.status)), all: list };
  const rows = byTab[tab];
  const shown = byStage(rows, view.query.stage);
  const capture = !!user && canOpen(user.role, '/applications/new');
  return (
    <>
      <PageHeader icon={<Icon.doc />} title="All applications"
        desc="Every application captured by branch and loan officers, with its stage and decision. Open a row to see the case."
        actions={capture && <Link href="/applications/new" className="btn acc">New application</Link>} />
      <Tabs items={[['open', 'In progress', byTab.open.length], ['closed', 'Closed', byTab.closed.length], ['all', 'All', list.length]]} value={tab} onChange={setTab} />
      <section className="card" aria-label="Applications">
        <ListToolbar view={view} stages={stageOptions(rows)} shown={shown.length} total={rows.length} />
        <CaseList rows={shown} columns={COLUMNS} label="Applications" noun="applications" view={view} page={view.query.page} onPage={view.setPage}
          loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty={tab === 'closed' ? 'No closed applications yet' : 'No applications in progress'}
          emptyHint={capture ? 'Start one with New application.' : 'Applications appear here once an officer submits them.'} />
      </section>
    </>
  );
}
