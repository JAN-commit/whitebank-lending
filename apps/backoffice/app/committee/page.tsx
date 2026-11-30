'use client';
import { CaseList, DEFAULT_COLS, ListToolbar, type Col } from '@/components/CaseList';
import { Shell } from '@/components/Shell';
import { Icon } from '@whitebank/ui/icons';
import { pesos0 } from '@whitebank/ui/format';
import { Kpi, PageHeader } from '@whitebank/ui/ui';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';
import { useListView } from '@/lib/use-list-view';

/** The credit committee quorum (API collateral/ltv.ts COMMITTEE_QUORUM). */
const QUORUM = 3;
/** A secured case has a vote count (0 or more); a personal loan has null. */
const secured = (a: QueueItem) => a.committeeVotes != null;
const waitingOf = (apps: QueueItem[]) => apps.filter((a) => secured(a) && a.status === 'RECOMMENDED');
const decidedOf = (apps: QueueItem[]) => apps.filter((a) => secured(a) && !!a.committeeResolution);

/**
 * PRD F5 credit committee (spec home-loan-committee "Committee screen"): recommended secured cases with "n of 3" votes.
 * Voting happens on the case screen. The API checks the approver role on every vote.
 */
export default function CommitteePage() {
  return <Shell crumbs={[{ label: 'My work' }, { label: 'Committee' }]}><Committee /></Shell>;
}

function Committee() {
  const { apps: all } = useApps();
  const view = useListView();
  const waiting = waitingOf(all ?? []);
  const rows = waitingOf(view.apps ?? []);
  const columns: Col[] = [
    ...DEFAULT_COLS,
    { h: 'Recommended', cell: (a) => a.recommendation && a.recommendation.action !== 'DECLINE' ? <b>{pesos0(a.recommendation.amountCentavos)}</b> : <span className="subtle">Decline</span> },
    { h: 'Votes', num: true, cell: (a) => <span className="num">{a.committeeVotes} of {QUORUM}</span> },
  ];
  return (
    <>
      <PageHeader icon={<Icon.users />} title="Credit committee"
        desc={`Secured home loans are decided by the credit committee, not by one approver. Any approver may vote once on the case screen; at ${QUORUM} votes the majority decides and the minutes are stored on the case.`} />
      <div className="kpis k3">
        <Kpi label="Waiting for votes" value={all ? waiting.length : '-'} />
        <Kpi label="Votes cast" value={all ? waiting.reduce((s, a) => s + (a.committeeVotes ?? 0), 0) : '-'} sub="on open cases" />
        <Kpi label="Decided" value={all ? decidedOf(all).length : '-'} sub="all time" />
      </div>
      <section className="card" aria-label="Committee cases">
        <ListToolbar view={view} shown={rows.length} total={rows.length} />
        <CaseList rows={rows} columns={columns} label="Committee cases" noun="cases" view={view} page={view.query.page} onPage={view.setPage}
          loading={!view.apps && !view.error} error={view.error} onRetry={view.reload}
          empty="No committee cases waiting" emptyHint="A secured home loan appears here when the loan officer recommends it." />
      </section>
    </>
  );
}
