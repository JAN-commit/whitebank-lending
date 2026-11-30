'use client';
import { CaseList, DEFAULT_COLS, ListToolbar, type Col } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { pesos0 } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { Badge, Kpi, PageHeader } from '@whitebank/ui/ui';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

const ACTION_LABEL = { COUNTER_OFFER: 'Counter-offer', APPROVE: 'Approve', DECLINE: 'Decline' } as const;
// A secured case (committee votes not null) is decided on the Committee screen, not here.
const waitingOf = (apps: QueueItem[]) => apps.filter((a) => a.status === 'RECOMMENDED' && a.committeeVotes == null);
const amountOf = (a: QueueItem) => a.recommendation?.amountCentavos ?? 0;

export default function ApprovalsPage() {
  return <Shell crumbs={[{ label: 'My work' }, { label: 'Approvals' }]}><Approvals /></Shell>;
}

function Approvals() {
  const { user } = useSession();
  const { apps: all } = useApps();
  const view = useListView();
  const limit = user?.authorityLimitCentavos ?? 0;
  const waiting = waitingOf(all ?? []);
  const within = waiting.filter((a) => amountOf(a) <= limit);
  const rows = waitingOf(view.apps ?? []);
  const columns: Col[] = [
    ...DEFAULT_COLS,
    {
      h: 'Recommendation',
      cell: (a) => a.recommendation ? (
        <span className="cell-stack">
          <b>{ACTION_LABEL[a.recommendation.action]}{a.recommendation.action !== 'DECLINE' && ` ${pesos0(a.recommendation.amountCentavos)}`}</b>
          {a.recommendation.isOverride && <Badge tone="amber">Override</Badge>}
        </span>
      ) : <span className="subtle">-</span>,
    },
    { h: 'Authority', cell: (a) => amountOf(a) <= limit ? <span className="muted">Within your limit</span> : <Badge tone="red">Above your limit</Badge> },
  ];
  return (
    <>
      <PageHeader icon={<Icon.check />} title="Approvals"
        desc={`Recommendations waiting for an approver. Your authority is ${pesos0(limit)}; cases above it are read-only for you and need an approver with a higher limit.`} />
      <div className="kpis">
        <Kpi label="Waiting on you" value={all ? waiting.length : '-'} />
        <Kpi label="Within your authority" value={all ? within.length : '-'} sub={`up to ${pesos0(limit)}`} />
        <Kpi label="Approved" value={all ? all.filter((a) => a.approvedAmountCentavos && a.latestDecision?.outcome === 'REFER').length : '-'} sub="after referral" />
        <Kpi label="Your limit" value={pesos0(limit)} sub="approval authority" />
      </div>
      <section className="card" aria-label="Recommendations waiting">
        <ListToolbar view={view} shown={rows.length} total={rows.length} />
        <CaseList rows={rows} columns={columns} label="Recommendations waiting" noun="recommendations" view={view} page={view.query.page} onPage={view.setPage}
          loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty="No recommendations waiting" emptyHint="Cases appear here when a loan officer sends a recommendation." />
      </section>
    </>
  );
}
