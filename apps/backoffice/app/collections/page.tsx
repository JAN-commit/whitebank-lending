'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { type Overview } from '@/lib/collections';
import { api } from '@whitebank/ui/api';
import { DPD_BUCKET_LABEL, dateTime, labelOf, pesos0 } from '@whitebank/ui/format';
import { Icon } from '@whitebank/ui/icons';
import { useSession } from '@whitebank/ui/session';
import { Banner, Button, Card, ErrorState, Kpi, Kv, PageHeader, SimTag, Skeleton, toast } from '@whitebank/ui/ui';

/**
 * Delinquency overview (spec collections "Collections screens"): accounts and overdue per days-past-due bucket from the
 * simulated daily feed, and "Load feed" for Collections. Approvers see the figures only; the API checks the role again.
 */
export default function DelinquencyOverviewPage() {
  return <Shell crumbs={[{ label: 'Collections' }, { label: 'Delinquency overview' }]}><OverviewView /></Shell>;
}

function OverviewView() {
  const { user } = useSession();
  const [ov, setOv] = useState<Overview | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api<Overview>('/collections/overview').then((o) => { setOv(o); setError(null); }).catch(setError); }, []);
  useEffect(() => load(), [load]);

  const runFeed = async () => {
    setBusy(true);
    try {
      const r = await api<{ feedRef: string; accountsInFeed: number; newAccounts: number }>('/collections/feed/run', { method: 'POST' });
      toast.success('Feed loaded', `${r.accountsInFeed} delinquent loans in ${r.feedRef}, ${r.newAccounts} new.`);
      load();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const canRun = user?.role === 'COLLECTIONS';
  const max = Math.max(1, ...(ov?.buckets.map((b) => b.overdueCentavos) ?? [1]));
  return (
    <>
      <PageHeader icon={<Icon.down />} title="Delinquency overview"
        desc="From the daily delinquency feed sent by core banking. Each delinquent loan is placed in a days-past-due bucket; Current means 0 days past due."
        actions={canRun && <Button onClick={() => void runFeed()} disabled={busy}>{busy ? 'Loading feed...' : 'Load feed'}</Button>} />
      {error && !ov ? <div className="card"><ErrorState error={error} onRetry={load} /></div> : !ov ? <div className="card"><Skeleton rows={6} label="Loading the overview" /></div> : (
        <>
          {!ov.lastFeed && <Banner tone="info" title="No feed loaded yet.">{canRun ? 'Load the feed to fill the collector queue.' : 'Collections loads the daily feed.'}</Banner>}
          <div className="kpis">
            {ov.buckets.map((b) => <Kpi key={b.bucket} label={labelOf(DPD_BUCKET_LABEL, b.bucket)} value={b.accounts} sub={`accounts, ${pesos0(b.overdueCentavos)} overdue`} />)}
          </div>
          <div className="split">
            <Card title="Overdue by bucket" tag={<SimTag />}>
              {ov.buckets.map((b) => (
                <div key={b.bucket} className="rr">
                  <span style={{ width: 110 }}>{labelOf(DPD_BUCKET_LABEL, b.bucket)}</span>
                  <span style={{ flex: 1, height: 8, background: 'var(--sunken)', borderRadius: 999, overflow: 'hidden' }} aria-hidden="true">
                    <i style={{ display: 'block', height: '100%', width: `${(b.overdueCentavos / max) * 100}%`, background: b.bucket === '90+' ? 'var(--tone-red-fg)' : 'var(--accent)' }} />
                  </span>
                  <span className="v">{pesos0(b.overdueCentavos)}</span>
                </div>
              ))}
            </Card>
            <div className="stack">
              <Card title="Daily feed" tag={<SimTag />}>
                {ov.lastFeed ? (
                  <Kv items={[['Feed', <span key="f" className="mono">{ov.lastFeed.feedRef}</span>], ['As of', ov.lastFeed.asOfDate], ['Loans in feed', ov.lastFeed.accountsInFeed], ['Loaded', `${dateTime(ov.lastFeed.runAt)} by ${ov.lastFeed.runByName}`]]} />
                ) : <p className="muted" style={{ margin: 0 }}>Not loaded yet.</p>}
              </Card>
              <Card title="Work in progress">
                {canRun && <div className="rr"><Link href="/collections/queue">Broken promises to pay</Link><span className="v">{ov.brokenPromises}</span></div>}
                <div className="rr"><Link href="/collections/restructuring">Restructures in progress</Link><span className="v">{ov.openRestructures}</span></div>
                <div className="rr"><Link href="/collections/write-off">Write-offs waiting for approval</Link><span className="v">{ov.pendingWriteOffs}</span></div>
                <div className="rr">Restructured loans<span className="v">{ov.restructuredAccounts}</span></div>
                <div className="rr">Written-off loans<span className="v">{ov.writtenOffAccounts}</span></div>
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}
