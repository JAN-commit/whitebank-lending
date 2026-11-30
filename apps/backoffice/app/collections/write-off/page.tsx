'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { WRITE_OFF_LABEL, writeOffBookingAmount, type WriteOffRow } from '@/lib/collections';
import { api } from '@whitebank/ui/api';
import { pesos0 } from '@whitebank/ui/format';
import { Icon } from '@whitebank/ui/icons';
import { Badge, Kpi, ListState, PageHeader } from '@whitebank/ui/ui';

/**
 * Write-off and recovery list (spec collections "Collections screens"): loans 91 or more days past due, write-offs
 * recommended by Collections and approved by an approver within authority, and recoveries after write-off.
 */
export default function WriteOffPage() {
  return <Shell crumbs={[{ label: 'Collections' }, { label: 'Write-off and recovery' }]}><WriteOffView /></Shell>;
}

function WriteOffView() {
  const router = useRouter();
  const [rows, setRows] = useState<WriteOffRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(() => { api<WriteOffRow[]>('/collections/write-offs').then((x) => { setRows(x); setError(null); }).catch(setError); }, []);
  useEffect(() => load(), [load]);
  const all = rows ?? [];
  const written = all.filter((r) => r.writeOff?.status === 'WRITTEN_OFF');
  return (
    <>
      <PageHeader icon={<Icon.archive />} title="Write-off and recovery"
        desc="Loans 91 or more days past due can be recommended for write-off by Collections. An approver within authority approves it (never a collector), core books it once, then recoveries are tracked." />
      <div className="kpis">
        <Kpi label="Review due" value={rows ? all.filter((r) => !r.writeOff || r.writeOff.status === 'REJECTED').length : '-'} sub="91+ days, no recommendation" />
        <Kpi label="Waiting for approval" value={rows ? all.filter((r) => r.writeOff?.status === 'RECOMMENDED').length : '-'} />
        <Kpi label="Written off" value={rows ? pesos0(written.reduce((t, r) => t + (r.writeOff?.amountCentavos ?? 0), 0)) : '-'} sub={rows ? `${written.length} loans` : undefined} />
        <Kpi label="Recovered" value={rows ? pesos0(all.reduce((t, r) => t + r.recoveredCentavos, 0)) : '-'} sub="since write-off" />
      </div>
      <section className="card" aria-label="Write-offs">
        <ListState loading={!rows && !error} error={error} onRetry={() => { setError(null); load(); }} empty={all.length === 0 && 'No loans 91 or more days past due'}>
          <div className="tw"><table className="t">
            <thead><tr><th>Borrower</th><th>Loan</th><th className="r">Days past due</th><th className="r">Outstanding</th><th>Status</th><th className="r">Recovered</th></tr></thead>
            <tbody>{all.map((r) => {
              const wo = r.writeOff && r.writeOff.status !== 'REJECTED' ? r.writeOff : null;
              const [label, tone] = wo ? WRITE_OFF_LABEL[wo.status] : ['Review due', 'gray' as const];
              return (
                <tr key={r.loanNo} className="cl" tabIndex={0} onClick={() => router.push(`/loans/${r.loanNo}`)} onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/loans/${r.loanNo}`); }}>
                  <td><b className="strong">{r.borrowerName}</b></td>
                  <td className="mono" style={{ whiteSpace: 'nowrap' }}>{r.loanNo}</td>
                  <td className="r num">{wo ? wo.daysPastDue : r.daysPastDue}</td>
                  <td className="r num">{pesos0(wo?.status === 'RECOMMENDED' ? writeOffBookingAmount(wo, r) : wo ? wo.amountCentavos : r.outstandingCentavos)}</td>
                  <td><Badge tone={tone}>{label}</Badge>{wo?.status === 'RECOMMENDED' && <><br /><small className="muted">by {wo.recommendedByName}</small></>}</td>
                  <td className="r num">{pesos0(r.recoveredCentavos)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </ListState>
      </section>
    </>
  );
}
