import { Outcome, Reason, RoutedStatus, Routing } from '@whitebank/decision';
import { SLA_HOURS } from '../applications/sla';
import { ApplicationStatus } from '../applications/application.entity';
import {
  BucketStat, CodeCount, CollectionsReport, DecisionMixReport, FunnelRow, GroupStat, NotAvailable, PortfolioReport, Rate, StageStat,
} from './report.types';

/**
 * Pure report arithmetic (no database). The service loads rows; these functions count. Integer math only, so the
 * same inputs always give the same numbers (ADR-001: no floating point for business figures).
 */

const HOUR_MS = 3_600_000;

/** Days-past-due buckets of the delinquency feed, in order. "Current" (0 days) is not delinquent. */
export const DPD_BUCKETS = ['1-30', '31-60', '61-90', '90+'] as const;

/**
 * Where a decision with no stored routing went. Records written before routing existed ran with automation LIVE and no
 * kill switch, so the case went where the engine outcome said (spec reporting "Record without routing").
 */
const LIVE_STATUS: Record<Outcome, RoutedStatus> = { APPROVE: 'APPROVED', DECLINE: 'DECLINED', REFER: 'REFERRED', PENDING_MANUAL_REVIEW: 'PENDING_MANUAL_REVIEW' };
export const routingOrLive = (d: { outcome: Outcome; routing: Routing | null }): Pick<Routing, 'status' | 'reason'> =>
  d.routing ?? { status: LIVE_STATUS[d.outcome], reason: null };

/**
 * numerator / denominator as tenths of a percent, rounded half up. 2 of 3 -> 667. Zero denominator -> null.
 * Exact while numerator * 2000 stays a safe integer (numerator up to about 4.5e12, for money about PHP 45 billion).
 */
export function rateTenths(numerator: number, denominator: number): Rate {
  if (denominator === 0) return null;
  return Math.floor((numerator * 2000 + denominator) / (2 * denominator));
}

/** Average of `totalMs` over `count` items, as tenths of an hour, rounded half up. No items -> null. */
export function avgHoursTenths(totalMs: number, count: number): number | null {
  if (count === 0) return null;
  const unit = count * (HOUR_MS / 10);
  return Math.floor((totalMs * 2 + unit) / (2 * unit));
}

const na = (reason: string): NotAvailable => ({ available: false, reason });

export const NOT_AVAILABLE = {
  vintageCurves: na('Needs monthly loan performance history by booking month; this build stores only the latest delinquency state.'),
  rollRates: na('Needs month-end delinquency history to see how loans move between buckets; this build keeps only the latest daily feed.'),
  nplRatio: na('Needs the outstanding balance of the whole portfolio from core banking; no repayments are recorded here and the delinquency feed covers only delinquent loans.'),
  promiseKeptRate: na('Needs payment data from core banking to tell whether a promise was paid; payment allocation is not built.'),
  cureRate: na('Needs payment data from core banking to tell when a delinquent loan became current again; payment allocation is not built.'),
  autoApprovedPerformance: na('Needs repayment and delinquency data for auto-approved loans over time; no payment data from core banking in this build.'),
} as const;

// ---------- RPT-001 origination funnel ----------

export interface FunnelInput {
  channel: string;
  productCode: string;
  productName: string;
  submitted: boolean;
  approved: boolean;
  declined: boolean;
  booked: boolean;
}

export function funnel(apps: FunnelInput[]): { rows: FunnelRow[]; total: FunnelRow } {
  const blank = (channel: string | null, productCode: string | null, productName: string | null): FunnelRow =>
    ({ channel, productCode, productName, started: 0, submitted: 0, approved: 0, declined: 0, booked: 0, submitToBookedRate: null });
  const add = (r: FunnelRow, a: FunnelInput) => {
    r.started++;
    if (a.submitted) r.submitted++;
    if (a.approved) r.approved++;
    if (a.declined) r.declined++;
    if (a.booked) r.booked++;
  };
  const rows = new Map<string, FunnelRow>();
  const total = blank(null, null, null);
  for (const a of apps) {
    const k = `${a.channel}|${a.productCode}`;
    if (!rows.has(k)) rows.set(k, blank(a.channel, a.productCode, a.productName));
    add(rows.get(k)!, a);
    add(total, a);
  }
  const out = [...rows.values()].sort((x, y) => `${x.channel}${x.productCode}`.localeCompare(`${y.channel}${y.productCode}`));
  for (const r of [...out, total]) r.submitToBookedRate = rateTenths(r.booked, r.submitted);
  return { rows: out, total };
}

// ---------- RPT-002 turnaround and SLA ----------

export interface ActivityInput {
  applicationId: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorName: string;
  actorRole: string;
  createdAt: Date;
}

export interface CompletedStage { status: string; ms: number; team: string; user: string; targetHours: number | null; withinTarget: boolean | null }

/**
 * A row moving a case into status S opens stage S; the next row moving it out of S closes it. The person who moved
 * it out is credited (team = their role). Stages still open are not counted.
 */
export function completedStages(activities: ActivityInput[]): CompletedStage[] {
  const byApp = new Map<string, ActivityInput[]>();
  for (const a of activities) {
    if (!a.toStatus || a.toStatus === a.fromStatus) continue;
    (byApp.get(a.applicationId) ?? byApp.set(a.applicationId, []).get(a.applicationId)!).push(a);
  }
  const out: CompletedStage[] = [];
  for (const rows of byApp.values()) {
    rows.sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime());
    let open: { status: string; since: Date } | null = null;
    for (const r of rows) {
      if (open && r.fromStatus === open.status) {
        const ms = r.createdAt.getTime() - open.since.getTime();
        const target = SLA_HOURS[open.status as ApplicationStatus] ?? null;
        out.push({ status: open.status, ms, team: r.actorRole, user: r.actorName, targetHours: target, withinTarget: target === null ? null : ms <= target * HOUR_MS });
      }
      open = { status: r.toStatus!, since: r.createdAt };
    }
  }
  return out;
}

export function turnaround(stages: CompletedStage[]): { byStage: StageStat[]; byTeam: GroupStat[]; byUser: GroupStat[] } {
  const stageMap = new Map<string, CompletedStage[]>();
  const teamMap = new Map<string, CompletedStage[]>();
  const userMap = new Map<string, CompletedStage[]>();
  const push = (m: Map<string, CompletedStage[]>, k: string, s: CompletedStage) => (m.get(k) ?? m.set(k, []).get(k)!).push(s);
  for (const s of stages) {
    push(stageMap, s.status, s);
    push(teamMap, s.team, s);
    push(userMap, `${s.user}|${s.team}`, s);
  }
  const sum = (xs: CompletedStage[]) => xs.reduce((t, s) => t + s.ms, 0);
  const byStage: StageStat[] = [...stageMap.entries()].map(([status, xs]) => {
    const target = SLA_HOURS[status as ApplicationStatus] ?? null;
    const within = target === null ? null : xs.filter((s) => s.withinTarget).length;
    return { status, completed: xs.length, avgHoursTenths: avgHoursTenths(sum(xs), xs.length), targetHours: target, withinTarget: within, withinTargetRate: within === null ? null : rateTenths(within, xs.length) };
  });
  const group = (key: string, team: string, xs: CompletedStage[]): GroupStat => {
    const withSla = xs.filter((s) => s.withinTarget !== null).length;
    const within = xs.filter((s) => s.withinTarget).length;
    return { key, team, completed: xs.length, avgHoursTenths: avgHoursTenths(sum(xs), xs.length), withSla, withinTarget: within, withinTargetRate: rateTenths(within, withSla) };
  };
  const byTeam = [...teamMap.entries()].map(([team, xs]) => group(team, team, xs));
  const byUser = [...userMap.entries()].map(([k, xs]) => { const [user, team] = k.split('|'); return group(user, team, xs); });
  const order = Object.keys(SLA_HOURS);
  byStage.sort((a, b) => (order.indexOf(a.status) + 1 || 99) - (order.indexOf(b.status) + 1 || 99) || a.status.localeCompare(b.status));
  byTeam.sort((a, b) => b.completed - a.completed || a.key.localeCompare(b.key));
  byUser.sort((a, b) => b.completed - a.completed || a.key.localeCompare(b.key));
  return { byStage, byTeam, byUser };
}

// ---------- RPT-003 decision mix ----------

export interface DecisionInput { applicationId: string; sequence: number; outcome: Outcome; reasons: Reason[]; routing: Routing | null }
export interface RecommendationInput { applicationId: string; isOverride: boolean; overrideReasonCode: string | null }

/**
 * Classified by where each case actually went (routing.status), not the engine outcome: with the kill switch on or
 * automation SHADOW/OFF an engine APPROVE goes to an officer, and counting it as straight-through would overstate STP.
 * Records written before routing existed (null) were LIVE, so the engine outcome is where the case went.
 */
export function decisionMix(decisions: DecisionInput[], activeRecommendations: RecommendationInput[]): Omit<DecisionMixReport, 'asOf'> {
  // The service already loads one row per application (DISTINCT ON); this keeps the rule here, where it is unit tested.
  const latest = new Map<string, DecisionInput>();
  for (const d of decisions) {
    const cur = latest.get(d.applicationId);
    if (!cur || d.sequence > cur.sequence) latest.set(d.applicationId, d);
  }
  let autoApprove = 0, autoDecline = 0, referredByEngine = 0, referredByAutomation = 0, pendingManualReview = 0;
  const reasons = new Map<string, CodeCount>();
  for (const d of latest.values()) {
    const routing = routingOrLive(d);
    switch (routing.status) {
      case 'APPROVED': autoApprove++; break;
      case 'DECLINED': autoDecline++; break;
      case 'PENDING_MANUAL_REVIEW': pendingManualReview++; break;
      case 'REFERRED': if (routing.reason) referredByAutomation++; else referredByEngine++; break;
    }
    for (const r of d.reasons) {
      // Count by code only: engine messages carry one case's figures ("Score 520 is below ..."), so they are no label.
      const c = reasons.get(r.code) ?? { code: r.code, count: 0 };
      c.count++;
      reasons.set(r.code, c);
    }
  }
  const overrides = activeRecommendations.filter((r) => r.isOverride);
  const ovr = new Map<string, CodeCount>();
  for (const r of overrides) {
    const code = r.overrideReasonCode ?? 'NONE'; // the screen shows "No reason code"
    const c = ovr.get(code) ?? { code, count: 0 };
    c.count++;
    ovr.set(code, c);
  }
  const byCount = (a: CodeCount, b: CodeCount) => b.count - a.count || a.code.localeCompare(b.code);
  const decided = latest.size;
  return {
    decided, autoApprove, autoDecline, referredByEngine, referredByAutomation, pendingManualReview,
    routeShares: {
      autoApprove: rateTenths(autoApprove, decided), autoDecline: rateTenths(autoDecline, decided), referredByEngine: rateTenths(referredByEngine, decided),
      referredByAutomation: rateTenths(referredByAutomation, decided), pendingManualReview: rateTenths(pendingManualReview, decided),
    },
    straightThroughRate: rateTenths(autoApprove, decided),
    withRecommendation: activeRecommendations.length,
    overridden: overrides.length,
    overrideRate: rateTenths(overrides.length, activeRecommendations.length),
    reasonCodes: [...reasons.values()].sort(byCount),
    overrideReasons: [...ovr.values()].sort(byCount),
    autoApprovedPerformance: NOT_AVAILABLE.autoApprovedPerformance,
  };
}

// ---------- RPT-004 portfolio quality ----------

export interface FeedAccountInput { bucket: string; status: string; outstandingCentavos: number }

/**
 * One definition for both RPT-004 and RPT-005: a feed account is delinquent when it is not written off and is past
 * due (bucket 1-30 or later). A restructured loan back at 0 days past due ("Current") is not delinquent.
 */
export const isDelinquent = (a: { status: string; bucket: string }) => a.status !== 'WRITTEN_OFF' && a.bucket !== 'Current';

/** Delinquent feed accounts (DELINQUENT or RESTRUCTURED, past due) per days-past-due bucket. */
export function portfolioBuckets(accounts: FeedAccountInput[]): Pick<PortfolioReport, 'buckets' | 'total' | 'dpd90OutstandingCentavos'> {
  const live = accounts.filter(isDelinquent);
  const buckets: BucketStat[] = DPD_BUCKETS.map((b) => {
    const xs = live.filter((a) => a.bucket === b);
    return { bucket: b, accounts: xs.length, outstandingCentavos: xs.reduce((t, a) => t + a.outstandingCentavos, 0) };
  });
  const total: BucketStat = { bucket: 'Total', accounts: buckets.reduce((t, b) => t + b.accounts, 0), outstandingCentavos: buckets.reduce((t, b) => t + b.outstandingCentavos, 0) };
  return { buckets, total, dpd90OutstandingCentavos: buckets.find((b) => b.bucket === '90+')!.outstandingCentavos };
}

// ---------- RPT-005 collections performance ----------

export interface ContactInput { accountId: string; channel: string; outcome: string | null; automated: boolean }

export function collectionsPerformance(
  accounts: { id: string; status: string; bucket: string }[],
  contacts: ContactInput[],
  promisesRecorded: number,
  writtenOffCentavos: number,
  recoveredCentavos: number,
): Omit<CollectionsReport, 'asOf'> {
  const delinquent = accounts.filter(isDelinquent);
  const ids = new Set(delinquent.map((a) => a.id));
  const reached = new Set(contacts.filter((c) => c.channel === 'CALL' && !c.automated && c.outcome === 'SPOKE_TO_BORROWER' && ids.has(c.accountId)).map((c) => c.accountId));
  return {
    delinquentAccounts: delinquent.length,
    contactedAccounts: reached.size,
    contactRate: rateTenths(reached.size, delinquent.length),
    promisesRecorded,
    writtenOffCentavos,
    recoveredCentavos,
    recoveryRate: rateTenths(recoveredCentavos, writtenOffCentavos),
    promiseKeptRate: NOT_AVAILABLE.promiseKeptRate,
    cureRate: NOT_AVAILABLE.cureRate,
  };
}
