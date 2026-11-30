'use client';
import { DECISION_REASON_LABEL, labelOf, overrideReasonLabel } from '@whitebank/ui/format';
import type { CodeCount, DecisionMixReport, Rate } from '@whitebank/ui/types';
import { Card, Kpi } from '@whitebank/ui/ui';
import { Definition, NotAvailableNote, ReportPage, useReport } from '@/components/reports';
import { pct } from '@/lib/reports';

/** Reasons are grouped by code and labelled with fixed wording, never one case's message (spec reporting). */
function CodeTable({ title, rows, label }: { title: string; rows: CodeCount[]; label: (code: string) => string }) {
  return (
    <Card title={title} flush className="mt-4">
      <div className="tw"><table className="t">
        <thead><tr><th>Reason</th><th className="r">Cases</th></tr></thead>
        <tbody>{rows.length === 0 ? <tr><td colSpan={2} className="muted">None yet</td></tr> : rows.map((r) => <tr key={r.code}><td>{label(r.code)}</td><td className="num r">{r.count}</td></tr>)}</tbody>
      </table></div>
    </Card>
  );
}

/** LND-RPT-003: decision routing mix, reasons and overrides; PRD 7.5 straight-through and override rates. */
export default function DecisionsPage() {
  const { data, error, reload } = useReport<DecisionMixReport>('decisions');
  return (
    <ReportPage title="Decision mix" desc="Where automated decisions sent each case, why, and how often officers overrode the suggestion." asOf={data?.asOf} error={error} onRetry={reload} loading={!data}>
      {data && <>
        <div className="kpis">
          <Kpi label="Straight-through rate" value={pct(data.straightThroughRate)} sub={`${data.autoApprove} of ${data.decided} decided cases`} />
          <Kpi label="Override rate" value={pct(data.overrideRate)} sub={`${data.overridden} of ${data.withRecommendation} recommendations`} />
          <Kpi label="Auto-declined" value={data.autoDecline} />
          <Kpi label="Pending manual review" value={data.pendingManualReview} sub="a check service was unavailable" />
        </div>
        <Card title="Where cases went" flush>
          <div className="tw"><table className="t">
            <thead><tr><th>Route</th><th className="r">Cases</th><th className="r">Share</th></tr></thead>
            <tbody>{([
              ['Auto-approved', data.autoApprove, data.routeShares.autoApprove],
              ['Auto-declined', data.autoDecline, data.routeShares.autoDecline],
              ['Referred by the decision rules', data.referredByEngine, data.routeShares.referredByEngine],
              ['Sent to an officer by the automation setting (kill switch, shadow mode or automation off)', data.referredByAutomation, data.routeShares.referredByAutomation],
              ['Pending manual review', data.pendingManualReview, data.routeShares.pendingManualReview],
            ] as [string, number, Rate][]).map(([l, n, share]) => <tr key={l}><td className="wide">{l}</td><td className="num r">{n}</td><td className="num r">{pct(share)}</td></tr>)}</tbody>
          </table></div>
        </Card>
        <CodeTable title="Decision reasons" rows={data.reasonCodes} label={(c) => labelOf(DECISION_REASON_LABEL, c)} />
        <CodeTable title="Override reasons" rows={data.overrideReasons} label={overrideReasonLabel} />
        <div className="mt-4"><NotAvailableNote label="Auto-approved loan performance" na={data.autoApprovedPerformance} /></div>
        <Definition>Each application counts once, by its latest decision. Cases are grouped by where they were actually sent, not by what the rules suggested: with the kill switch on or automation in shadow mode, an approve suggestion still goes to an officer and is not straight-through.</Definition>
      </>}
    </ReportPage>
  );
}
