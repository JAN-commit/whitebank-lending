'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { RESTRUCTURE_LABEL, restructureBookingAmount, restructureTerms, type RestructureRow } from '@/lib/collections';
import { api } from '@whitebank/ui/api';
import { pesos0 } from '@whitebank/ui/format';
import { Icon } from '@whitebank/ui/icons';
import { useSession } from '@whitebank/ui/session';
import { Badge, Kpi, ListState, PageHeader } from '@whitebank/ui/ui';

/**
 * Restructuring list (spec collections "Collections screens"): borrower requests, collector proposals and approver
 * decisions. Approvers decide on the loan screen within their authority; the API checks the limit again.
 */
export default function RestructuringPage() {
  return <Shell crumbs={[{ label: 'Collections' }, { label: 'Restructuring' }]}><RestructuringView /></Shell>;
}

function RestructuringView() {
  const router = useRouter();
  const { user } = useSession();
  const [rows, setRows] = useState<RestructureRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(() => { api<RestructureRow[]>('/collections/restructures').then((x) => { setRows(x); setError(null); }).catch(setError); }, []);
  useEffect(() => load(), [load]);
  const all = rows ?? [];
  const isApprover = user?.role === 'APPROVER';
  const limit = user?.authorityLimitCentavos ?? 0;
  return (
    <>
      <PageHeader icon={<Icon.refresh />} title="Restructuring"
        desc={isApprover
          ? `Proposals from collectors for your decision. Your authority is ${pesos0(limit)} of outstanding balance; anything above it needs an approver with a higher limit. Approved restructures are booked in core.`
          : 'Borrower requests and collector proposals. An approver other than the proposer decides within authority, then the new schedule is booked in core.'} />
      <div className="kpis">
        <Kpi label="Requested" value={rows ? all.filter((r) => r.status === 'REQUESTED').length : '-'} sub="waiting for proposed terms" />
        <Kpi label="Proposed" value={rows ? all.filter((r) => r.status === 'PROPOSED').length : '-'} sub="waiting for an approver" />
        <Kpi label="Approved and booked" value={rows ? all.filter((r) => r.status === 'BOOKED').length : '-'} />
        <Kpi label="Rejected" value={rows ? all.filter((r) => r.status === 'REJECTED').length : '-'} />
      </div>
      <section className="card" aria-label="Restructures">
        <ListState loading={!rows && !error} error={error} onRetry={() => { setError(null); load(); }} empty={all.length === 0 && 'No restructuring requests'}
          emptyHint="Borrower requests appear here once recorded on the loan screen.">
          <div className="tw"><table className="t">
            <thead><tr><th>Borrower</th><th>Loan</th><th>Request</th><th>Proposed terms</th><th className="r">Outstanding</th><th>Status</th></tr></thead>
            <tbody>{all.map((r) => {
              const [label, tone] = RESTRUCTURE_LABEL[r.status];
              // What the approval books and checks against authority (the live balance until a booking was attempted).
              const bal = r.status === 'PROPOSED' ? restructureBookingAmount(r, { outstandingCentavos: r.accountOutstandingCentavos }) : r.outstandingCentavos ?? r.accountOutstandingCentavos;
              return (
                <tr key={r.id} className="cl" tabIndex={0} onClick={() => router.push(`/loans/${r.loanNo}`)} onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/loans/${r.loanNo}`); }}>
                  <td><b className="strong">{r.borrowerName}</b></td>
                  <td className="mono" style={{ whiteSpace: 'nowrap' }}>{r.loanNo}</td>
                  <td style={{ maxWidth: 300 }}><small>{r.requestReason}</small><br /><small className="muted">{r.requestChannel}</small></td>
                  <td><small>{restructureTerms(r)}{r.estInstallmentCentavos ? `, about ${pesos0(r.estInstallmentCentavos)} a month` : ''}</small>{r.proposedByName && <><br /><small className="muted">by {r.proposedByName}</small></>}</td>
                  <td className="r num">{pesos0(bal)}{isApprover && r.status === 'PROPOSED' && bal > limit && <><br /><Badge tone="red">Above your limit</Badge></>}</td>
                  <td><Badge tone={tone}>{label}</Badge></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </ListState>
      </section>
    </>
  );
}
