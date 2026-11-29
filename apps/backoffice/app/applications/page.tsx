'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppTable } from '@/components/AppTable';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, ErrorBanner, PageHeader, Tabs } from '@whitebank/ui/ui';
import { CLOSED } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';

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

export default function ApplicationsPage() {
  const { user } = useSession();
  const { apps, error } = useApps();
  const [tab, setTab] = useState<'open' | 'closed' | 'all'>('open');
  const list = apps ?? [];
  const open = list.filter((a) => !CLOSED.includes(a.status));
  const closed = list.filter((a) => CLOSED.includes(a.status));
  const capture = user?.role === 'BRANCH_OFFICER' || user?.role === 'LOAN_OFFICER';
  return (
    <Shell crumbs={[{ label: 'Applications' }, { label: 'All applications' }]}>
      <PageHeader icon={<Icon.doc />} title="All applications"
        desc="Every application captured by branch and loan officers, with its stage and decision."
        actions={capture && <Link href="/applications/new" className="btn acc">New assisted application</Link>} />
      <Tabs items={[['open', 'In progress', open.length], ['closed', 'Closed', closed.length], ['all', 'All', list.length]]} value={tab} onChange={setTab} />
      <ErrorBanner error={error} />
      <div className="card"><div className="bd np">
        <AppTable rows={tab === 'open' ? open : tab === 'closed' ? closed : list} loading={!apps && !error} empty="No applications" extra={[{ h: 'Outcome', cell: (a) => <Outcome a={a} /> }]} />
      </div></div>
    </Shell>
  );
}
