import { decide } from './engine';
import { HarnessCase, HarnessReport, Outcome, RuleSetConfig } from './types';

const empty = (): Record<Outcome, number> => ({ APPROVE: 0, REFER: 0, DECLINE: 0, PENDING_MANUAL_REVIEW: 0 });

/**
 * PRD F8 test harness: re-decide past applications from their stored inputs under a candidate rule set and compare with
 * what was decided at the time. Pure: no database, no clock. Rows whose outcome changed come first.
 */
export function runHarness(cases: HarnessCase[], candidate: RuleSetConfig): HarnessReport {
  const report: HarnessReport = { candidateVersion: candidate.version, total: cases.length, changed: 0, before: empty(), after: empty(), rows: [] };
  for (const c of cases) {
    const r = decide(c.inputs, candidate);
    report.before[c.before.outcome]++;
    report.after[r.outcome]++;
    if (r.outcome !== c.before.outcome) report.changed++;
    report.rows.push({
      applicationId: c.applicationId, ref: c.ref, applicantName: c.applicantName, beforeVersion: c.before.ruleSetVersion,
      beforeOutcome: c.before.outcome, afterOutcome: r.outcome, beforeScore: c.before.score, afterScore: r.score,
    });
  }
  // Array.prototype.sort is stable, so cases keep their order inside each group.
  report.rows.sort((x, y) => Number(y.beforeOutcome !== y.afterOutcome) - Number(x.beforeOutcome !== x.afterOutcome));
  return report;
}
