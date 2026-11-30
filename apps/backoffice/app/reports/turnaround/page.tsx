'use client';
import { STATUS_META } from '@whitebank/ui/format';
import type { GroupStat, TurnaroundReport } from '@whitebank/ui/types';
import { Banner, Card } from '@whitebank/ui/ui';
import { Definition, ReportPage, useReport } from '@/components/reports';
import { hrs, pct, teamLabel } from '@/lib/reports';

/** Plain stage name; a status this screen does not know yet reads "Other stage", never a raw code. */
const statusLabel = (s: string) => STATUS_META[s as keyof typeof STATUS_META]?.label ?? 'Other stage';

function GroupTable({ title, person, rows }: { title: string; person?: boolean; rows: GroupStat[] }) {
  return (
    <Card title={title} flush className="mt-4">
      <div className="tw"><table className="t">
        <thead><tr><th>{person ? 'Person' : 'Team'}</th>{person && <th>Team</th>}<th className="r">Stages completed</th><th className="r">Average time</th><th className="r">Within SLA</th></tr></thead>
        <tbody>{rows.length === 0 ? <tr><td colSpan={person ? 5 : 4} className="muted">No completed stages yet</td></tr> : rows.map((r) => (
          <tr key={`${r.key}-${r.team}`}>
            <td><b className="strong">{person ? r.key : teamLabel(r.key)}</b></td>{person && <td className="muted">{teamLabel(r.team)}</td>}
            <td className="num r">{r.completed}</td><td className="num r">{hrs(r.avgHoursTenths)}</td>
            <td className="num r">{r.withSla === 0 ? <span className="muted">No SLA stages</span> : `${pct(r.withinTargetRate)} (${r.withinTarget} of ${r.withSla})`}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

/** LND-RPT-002: turnaround time and SLA compliance by stage, team and person (spec reporting). */
export default function TurnaroundPage() {
  const { data, error, reload } = useReport<TurnaroundReport>('turnaround');
  return (
    <ReportPage title="Turnaround and SLA" desc="How long cases stay in each stage, and how often the stage finished within its SLA target." asOf={data?.asOf} error={error} onRetry={reload} loading={!data}>
      {data && <>
        {data.openPastSla.length > 0 && (
          <div className="mb-4"><Banner tone="bad" title="Open cases past their SLA now:">{data.openPastSla.map((o) => `${statusLabel(o.status)} ${o.count}`).join(' · ')}</Banner></div>
        )}
        <Card title="By stage" flush>
          <div className="tw"><table className="t">
            <thead><tr><th>Stage</th><th className="r">Completed</th><th className="r">Average time</th><th className="r">SLA target</th><th className="r">Within SLA</th></tr></thead>
            <tbody>{data.byStage.length === 0 ? <tr><td colSpan={5} className="muted">No completed stages yet</td></tr> : data.byStage.map((s) => (
              <tr key={s.status}>
                <td><b className="strong">{statusLabel(s.status)}</b></td>
                <td className="num r">{s.completed}</td><td className="num r">{hrs(s.avgHoursTenths)}</td>
                <td className="num r">{s.targetHours === null ? <span className="muted">No target</span> : `${s.targetHours} h`}</td>
                <td className="num r">{s.withinTarget === null ? '-' : `${pct(s.withinTargetRate)} (${s.withinTarget} of ${s.completed})`}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
        <GroupTable title="By team" rows={data.byTeam} />
        <GroupTable title="By person" person rows={data.byUser} />
        <Definition>A stage starts when a case moves into a status and ends when it moves out. The person who moved it out is credited, and their role is the team. Stages still open are not averaged. SLA targets are wall-clock hours (business hours and holidays are not modelled).</Definition>
      </>}
    </ReportPage>
  );
}
