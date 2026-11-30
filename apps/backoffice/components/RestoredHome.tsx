'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@whitebank/ui/api';
import { AUTOMATION_MODE_LABEL, DPD_BUCKET_LABEL, labelOf, php } from '@whitebank/ui/format';
import type { User } from '@whitebank/ui/types';
import { Button, Card, EmptyState, ErrorState, Kpi, Skeleton, toast } from '@whitebank/ui/ui';
import {
  collectionsHome, complianceHome, governanceHome,
  type AmlEscalationRow, type CollectionsOverview, type CollectorQueueRow, type GovernanceOverview, type RestoredHome,
} from '@/lib/home';

/**
 * Home for compliance, credit risk, the tenant admin and collections (spec staff-home "Home for the restored roles"):
 * their own work instead of case counts. Each reads the endpoint of its flow; the figures come from lib/home.ts.
 */
async function load(role: User['role']): Promise<RestoredHome> {
  switch (role) {
    case 'COMPLIANCE':
      return complianceHome(await api<AmlEscalationRow[]>('/compliance/aml-escalations'));
    case 'COLLECTIONS': {
      const [overview, queue] = await Promise.all([api<CollectionsOverview>('/collections/overview'), api<CollectorQueueRow[]>('/collections/queue')]);
      return collectionsHome(overview, queue);
    }
    default:
      return governanceHome(await api<GovernanceOverview>('/governance'));
  }
}

export function RestoredHomeCard({ user }: { user: User }) {
  const [home, setHome] = useState<RestoredHome | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { load(user.role).then(setHome).catch(setError); }, [user.role]);
  const reload = useCallback(() => { setError(null); load(user.role).then(setHome).catch(setError); }, [user.role]);

  // Collections before the first feed run: load today's delinquency feed from Home (simulated core banking).
  const loadFeed = async () => {
    setBusy(true);
    try {
      await api('/collections/feed/run', { method: 'POST' });
      toast.success('Delinquency feed loaded');
      reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <Card title="Your work"><ErrorState error={error} onRetry={reload} /></Card>;
  if (!home) return <Card title="Your work"><Skeleton rows={3} label="Loading your work" /></Card>;

  switch (home.kind) {
    case 'compliance':
      return (
        <div className="kpis k2">
          <Link href="/aml" className="card kpi home-tile"><p>Open AML escalations</p><b>{home.openEscalations}</b><small className="tile-go">AML escalations <span aria-hidden="true">→</span></small></Link>
          <Link href="/audit" className="card kpi home-tile"><p>Case activity</p><b>Audit log</b><small className="tile-go">Audit log <span aria-hidden="true">→</span></small></Link>
        </div>
      );
    case 'governance':
      return (
        <div className="kpis k2">
          <Link href="/decisioning" className="card kpi home-tile"><p>Rule sets in review</p><b>{home.inReview.length}</b><small className="tile-go">{home.inReview.length ? home.inReview.join(', ') : 'Decisioning'} <span aria-hidden="true">→</span></small></Link>
          <Link href="/decisioning" className={`card kpi home-tile${home.killSwitch ? ' bad' : ''}`}>
            <p>Personal loan automation</p><b>{home.killSwitch ? 'Kill switch on' : labelOf(AUTOMATION_MODE_LABEL, home.automationMode)}</b>
            <small className="tile-go">Decisioning <span aria-hidden="true">→</span></small>
          </Link>
        </div>
      );
    case 'collections':
      return <CollectionsHome home={home} busy={busy} onLoadFeed={loadFeed} />;
  }
}

function CollectionsHome({ home, busy, onLoadFeed }: { home: Extract<RestoredHome, { kind: 'collections' }>; busy: boolean; onLoadFeed: () => void }) {
  if (!home.feedLoaded) {
    return (
      <Card title="Delinquent accounts">
        <EmptyState title={home.message} action={<Button onClick={onLoadFeed} disabled={busy}>{busy ? 'Loading feed...' : home.action}</Button>}>
          Load today&apos;s delinquency feed from core banking (simulated) to start working accounts.
        </EmptyState>
      </Card>
    );
  }
  return (
    <>
      <div className="kpis k2">
        <Kpi label="Delinquent accounts" value={home.delinquentAccounts} />
        <Kpi label="Promises due today" value={home.promisesDueToday} />
      </div>
      <Card title="Delinquent accounts by days past due" flush>
        <div className="tw"><table className="t">
          <thead><tr><th>Days past due</th><th className="r">Accounts</th><th className="r">Outstanding</th></tr></thead>
          <tbody>{home.buckets.map((b) => <tr key={b.bucket}><td>{labelOf(DPD_BUCKET_LABEL, b.bucket)}</td><td className="num r">{b.accounts}</td><td className="num r">{php(b.outstandingCentavos)}</td></tr>)}</tbody>
        </table></div>
      </Card>
    </>
  );
}
