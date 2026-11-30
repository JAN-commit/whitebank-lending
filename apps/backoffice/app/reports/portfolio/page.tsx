'use client';
import { DPD_BUCKET_LABEL, labelOf, php } from '@whitebank/ui/format';
import type { PortfolioReport } from '@whitebank/ui/types';
import { Card, Kpi } from '@whitebank/ui/ui';
import { Definition, NotAvailableNote, ReportPage, useReport } from '@/components/reports';

/** LND-RPT-004: portfolio quality from what this build has (booked loans, delinquency feed). */
export default function PortfolioPage() {
  const { data, error, reload } = useReport<PortfolioReport>('portfolio');
  return (
    <ReportPage title="Portfolio quality" desc="Loans booked here, and delinquent loans by days past due from the daily delinquency feed." asOf={data?.asOf} error={error} onRetry={reload} loading={!data}>
      {data && <>
        <div className="kpis k3">
          <Kpi label="Loans booked here" value={data.bookedCount} sub={php(data.bookedPrincipalCentavos)} />
          <Kpi label="Delinquent loans in the feed" value={data.total.accounts} sub={php(data.total.outstandingCentavos)} />
          <Kpi label="Over 90 days past due" value={php(data.dpd90OutstandingCentavos)} sub="outstanding balance" />
        </div>
        <Card title="Days past due" tag={data.feedAsOf ? `Feed as of ${data.feedAsOf}` : 'No feed loaded yet'} flush>
          <div className="tw"><table className="t">
            <thead><tr><th>Days past due</th><th className="r">Loans</th><th className="r">Outstanding</th></tr></thead>
            <tbody>{data.buckets.map((b) => <tr key={b.bucket}><td>{labelOf(DPD_BUCKET_LABEL, b.bucket)}</td><td className="num r">{b.accounts}</td><td className="num r">{php(b.outstandingCentavos)}</td></tr>)}</tbody>
            <tfoot><tr><td>Total</td><td className="num r">{data.total.accounts}</td><td className="num r">{php(data.total.outstandingCentavos)}</td></tr></tfoot>
          </table></div>
        </Card>
        <Definition>Delinquent and restructured loans that are past due count; written-off loans and restructured loans back at 0 days past due are left out. The feed loans are the simulated core banking delinquency feed, not the loans booked in this demo.</Definition>
        <NotAvailableNote label="Vintage curves" na={data.vintageCurves} />
        <NotAvailableNote label="Roll rates" na={data.rollRates} />
        <NotAvailableNote label="Non-performing loan ratio" na={data.nplRatio} />
      </>}
    </ReportPage>
  );
}
