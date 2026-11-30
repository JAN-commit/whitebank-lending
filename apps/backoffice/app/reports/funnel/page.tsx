'use client';
import { CHANNEL_LABEL, labelOf } from '@whitebank/ui/format';
import type { FunnelReport, FunnelRow } from '@whitebank/ui/types';
import { Card, Kpi } from '@whitebank/ui/ui';
import { Definition, ReportPage, useReport } from '@/components/reports';
import { pct } from '@/lib/reports';

/** LND-RPT-001: origination funnel by channel and product (spec reporting "Origination funnel"). */
export default function FunnelPage() {
  const { data, error, reload } = useReport<FunnelReport>('funnel');
  const cells = (r: FunnelRow) => (
    <>
      <td className="num r">{r.started}</td><td className="num r">{r.submitted}</td><td className="num r">{r.approved}</td>
      <td className="num r">{r.declined}</td><td className="num r">{r.booked}</td><td className="num r">{pct(r.submitToBookedRate)}</td>
    </>
  );
  return (
    <ReportPage title="Origination funnel" desc="How many applications start, get submitted, approved, declined and booked, by channel and product." asOf={data?.asOf} error={error} onRetry={reload} loading={!data}>
      {data && <>
        <div className="kpis">
          <Kpi label="Started" value={data.total.started} />
          <Kpi label="Submitted" value={data.total.submitted} />
          <Kpi label="Approved" value={data.total.approved} sub={`${data.total.declined} declined`} />
          <Kpi label="Booked" value={data.total.booked} sub={`${pct(data.total.submitToBookedRate)} of submitted`} />
        </div>
        <Card title="By channel and product" flush>
          <div className="tw"><table className="t">
            <thead><tr><th>Channel</th><th>Product</th><th className="r">Started</th><th className="r">Submitted</th><th className="r">Approved</th><th className="r">Declined</th><th className="r">Booked</th><th className="r">Booked of submitted</th></tr></thead>
            <tbody>{data.rows.length === 0
              ? <tr><td colSpan={8} className="muted">No applications yet</td></tr>
              : data.rows.map((r) => <tr key={`${r.channel}-${r.productCode}`}><td>{labelOf(CHANNEL_LABEL, r.channel)}</td><td>{r.productName}</td>{cells(r)}</tr>)}
            </tbody>
            {data.rows.length > 0 && <tfoot><tr><td>All channels</td><td>All products</td>{cells(data.total)}</tr></tfoot>}
          </table></div>
        </Card>
        <Definition>Started: every application, drafts included. Submitted: sent for a decision. Approved: approved automatically, by an approver or by the credit committee. Booked: a loan account exists in core banking (simulated).</Definition>
      </>}
    </ReportPage>
  );
}
