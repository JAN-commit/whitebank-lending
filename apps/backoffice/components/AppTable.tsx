'use client';
import { useRouter } from 'next/navigation';
import { CHANNEL_LABEL, pesos0 } from '@whitebank/ui/format';
import type { QueueItem } from '@/lib/types-list';
import { Grade, initials, SlaCell, StagePill } from '@whitebank/ui/ui';

export type Extra = { h: string; cell: (a: QueueItem) => React.ReactNode };

/** Reason column: the first decision reason, as the prototype shows the first referral trigger. */
export function reasonOf(a: QueueItem): string {
  const d = a.latestDecision;
  if (d?.reasons?.length) return d.reasons[0].message;
  if (a.status === 'DRAFT') return 'Draft, not submitted';
  if (d?.outcome === 'APPROVE') return '';
  return '';
}

/**
 * The prototype's application table: Applicant, Product, Amount, Stage, Reason, Grade, SLA, plus extra columns.
 * Rows open the case.
 */
export function AppTable({ rows, extra = [], empty = 'Queue is clear', loading }: { rows: QueueItem[]; extra?: Extra[]; empty?: string; loading?: boolean }) {
  const router = useRouter();
  if (loading) return <div className="empty">Loading...</div>;
  if (!rows.length) return <div className="empty"><b>{empty}</b></div>;
  return (
    <div className="tw">
      <table className="t">
        <thead><tr><th>Applicant</th><th>Product</th><th>Amount</th><th>Stage</th><th>Reason</th><th>Grade</th><th>SLA</th>{extra.map((x) => <th key={x.h}>{x.h}</th>)}</tr></thead>
        <tbody>
          {rows.map((a) => {
            const reason = reasonOf(a);
            const amount = a.approvedAmountCentavos ?? a.requestedAmountCentavos;
            const tenor = a.approvedTenorMonths ?? a.requestedTenorMonths;
            return (
              <tr key={a.id} className="cl" onClick={() => router.push(`/cases/${a.id}`)}>
                <td><div className="who"><span className="ini">{initials(a.applicant?.fullName ?? '?')}</span><div><b>{a.applicant?.fullName}</b><small className="mono">{a.ref}</small></div></div></td>
                <td>{a.product?.name}<br /><small className="muted">{CHANNEL_LABEL[a.channel] ?? 'Branch'}</small></td>
                <td><span className="num strong">{amount == null ? '-' : pesos0(amount)}</span><br /><small className="muted">{tenor ?? '-'} months</small></td>
                <td><StagePill status={a.status} /></td>
                <td style={{ maxWidth: 240 }}>{reason ? <small>{reason}</small> : <span className="subtle">-</span>}</td>
                <td><Grade g={a.latestDecision?.grade} /></td>
                <td><SlaCell sla={a.sla} /></td>
                {extra.map((x) => <td key={x.h}>{x.cell(a)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
