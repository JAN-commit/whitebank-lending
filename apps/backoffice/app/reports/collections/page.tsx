'use client';
import { php } from '@whitebank/ui/format';
import type { CollectionsReport } from '@whitebank/ui/types';
import { Kpi } from '@whitebank/ui/ui';
import { Definition, NotAvailableNote, ReportPage, useReport } from '@/components/reports';
import { pct } from '@/lib/reports';

/** LND-RPT-005: collections performance from contacts, promises, write-offs and recoveries. */
export default function CollectionsReportPage() {
  const { data, error, reload } = useReport<CollectionsReport>('collections');
  return (
    <ReportPage title="Collections performance" desc="How many delinquent borrowers collectors reached, and how much was recovered after write-off." asOf={data?.asOf} error={error} onRetry={reload} loading={!data}>
      {data && <>
        <div className="kpis">
          <Kpi label="Contact rate" value={pct(data.contactRate)} sub={`${data.contactedAccounts} of ${data.delinquentAccounts} delinquent loans`} />
          <Kpi label="Promises to pay" value={data.promisesRecorded} sub="recorded" />
          <Kpi label="Written off" value={php(data.writtenOffCentavos)} />
          <Kpi label="Recovery rate" value={pct(data.recoveryRate)} sub={`${php(data.recoveredCentavos)} recovered`} />
        </div>
        <Definition>Contact rate: delinquent loans (past due, not written off; the same loans as in Portfolio quality) where a collector spoke to the borrower on a call, over all delinquent loans. Automated reminders do not count. Recovery rate: recoveries over approved write-offs.</Definition>
        <NotAvailableNote label="Promise-kept rate" na={data.promiseKeptRate} />
        <NotAvailableNote label="Cure rate" na={data.cureRate} />
      </>}
    </ReportPage>
  );
}
