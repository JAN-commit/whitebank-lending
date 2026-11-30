'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { BUCKETS, dpdTone, PRODUCT_NAME, type QueueAccount, shortDate } from '@/lib/collections';
import { api } from '@whitebank/ui/api';
import { DPD_BUCKET_LABEL, labelOf, pesos0 } from '@whitebank/ui/format';
import { Icon } from '@whitebank/ui/icons';
import { Badge, Kpi, ListState, PageHeader, Tabs } from '@whitebank/ui/ui';

type Tab = 'all' | (typeof BUCKETS)[number];

/**
 * Collector queue (spec collections "Collections screens"): delinquent loans by bucket with last contact, promise to pay
 * (broken when its date has passed) and calls made today. Collections only; the API refuses other roles.
 */
export default function CollectorQueuePage() {
  return <Shell crumbs={[{ label: 'Collections' }, { label: 'Collector queue' }]}><QueueView /></Shell>;
}

function QueueView() {
  const router = useRouter();
  const [rows, setRows] = useState<QueueAccount[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tab, setTab] = useState<Tab>('all');
  const load = useCallback(() => { api<QueueAccount[]>('/collections/queue').then((x) => { setRows(x); setError(null); }).catch(setError); }, []);
  useEffect(() => load(), [load]);

  const all = rows ?? [];
  const list = tab === 'all' ? all : all.filter((r) => r.bucket === tab);
  const open = all.filter((r) => r.promise && !r.promise.broken).length;
  const broken = all.filter((r) => r.promise?.broken).length;
  return (
    <>
      <PageHeader icon={<Icon.phone />} title="Collector queue"
        desc="Delinquent loans from the daily feed. The fair collection rules block calls outside 8:00 AM to 8:00 PM Manila time, on Sundays, and after 3 calls to a loan in a day." />
      <div className="kpis">
        <Kpi label="Loans in queue" value={rows ? all.length : '-'} />
        <Kpi label="Open promises to pay" value={rows ? open : '-'} />
        <Kpi label="Broken promises" value={rows ? broken : '-'} sub="date passed, not kept" />
        <Kpi label="Overdue in queue" value={rows ? pesos0(all.reduce((t, r) => t + r.overdueCentavos, 0)) : '-'} />
      </div>
      <Tabs<Tab> value={tab} onChange={setTab} items={[['all', 'All', all.length], ...BUCKETS.map((b): [Tab, string, number] => [b, labelOf(DPD_BUCKET_LABEL, b), all.filter((r) => r.bucket === b).length])]} />
      <section className="card" aria-label="Collector queue">
        <ListState loading={!rows && !error} error={error} onRetry={() => { setError(null); load(); }} empty={list.length === 0 && 'No delinquent loans'}
          emptyHint={all.length === 0 ? <>Load the feed on the <Link href="/collections">Delinquency overview</Link>.</> : 'None in this bucket.'}>
          <div className="tw"><table className="t">
            <thead><tr><th>Borrower</th><th>Loan</th><th>Days past due</th><th className="r">Overdue</th><th>Last contact</th><th>Promise to pay</th><th className="r">Calls today</th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.loanNo} className="cl" tabIndex={0} onClick={() => router.push(`/loans/${r.loanNo}`)} onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/loans/${r.loanNo}`); }}>
                <td><b className="strong">{r.borrowerName}</b><br /><small className="muted">{PRODUCT_NAME[r.productCode] ?? r.productCode}</small></td>
                <td className="mono" style={{ whiteSpace: 'nowrap' }}>{r.loanNo}</td>
                <td><Badge tone={dpdTone(r.daysPastDue)}>{r.daysPastDue} days</Badge></td>
                <td className="r num">{pesos0(r.overdueCentavos)}</td>
                <td><small>{r.lastContact ? `${r.lastContact.summary}, ${shortDate(r.lastContact.at)}` : '-'}</small></td>
                <td>{r.promise ? (
                  r.promise.broken
                    ? <Badge tone="red">Broken: {pesos0(r.promise.amountCentavos)} due {shortDate(r.promise.promisedDate)}</Badge>
                    : <Badge tone="blue">{pesos0(r.promise.amountCentavos)} by {shortDate(r.promise.promisedDate)}</Badge>
                ) : <span className="subtle">-</span>}</td>
                <td className="r num">{r.callsToday}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </ListState>
      </section>
    </>
  );
}
