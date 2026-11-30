/**
 * Report shapes (PRD LND-RPT-001 to 005). Rates are integer tenths of a percent (607 = 60.7%), null when the
 * denominator is zero. Money is integer centavos. Hours are integer tenths of an hour (31 = 3.1 h).
 */
export type Rate = number | null;

/** A metric this build cannot compute honestly, with the reason shown to the reader. */
export interface NotAvailable { available: false; reason: string }


export interface FunnelRow {
  channel: string | null; // null on the total row
  productCode: string | null;
  productName: string | null;
  started: number;
  submitted: number;
  approved: number;
  declined: number;
  booked: number;
  submitToBookedRate: Rate;
}
export interface FunnelReport { asOf: string; rows: FunnelRow[]; total: FunnelRow }

export interface StageStat {
  status: string;
  completed: number;
  avgHoursTenths: number | null;
  targetHours: number | null;
  withinTarget: number | null; // null when the status has no SLA target
  withinTargetRate: Rate;
}
export interface GroupStat { key: string; team: string; completed: number; avgHoursTenths: number | null; withSla: number; withinTarget: number; withinTargetRate: Rate }
export interface TurnaroundReport {
  asOf: string;
  byStage: StageStat[];
  byTeam: GroupStat[];
  byUser: GroupStat[];
  openPastSla: { status: string; count: number }[];
}

/** A code and how many cases have it. The screens label codes with fixed wording (never one case's message). */
export interface CodeCount { code: string; count: number }
export interface DecisionMixReport {
  asOf: string;
  decided: number;
  autoApprove: number;
  autoDecline: number;
  referredByEngine: number;
  referredByAutomation: number;
  pendingManualReview: number;
  /** Each route's share of decided applications. */
  routeShares: { autoApprove: Rate; autoDecline: Rate; referredByEngine: Rate; referredByAutomation: Rate; pendingManualReview: Rate };
  straightThroughRate: Rate;
  withRecommendation: number;
  overridden: number;
  overrideRate: Rate;
  reasonCodes: CodeCount[];
  overrideReasons: CodeCount[];
  autoApprovedPerformance: NotAvailable;
}

export interface BucketStat { bucket: string; accounts: number; outstandingCentavos: number }
export interface PortfolioReport {
  asOf: string;
  bookedCount: number;
  bookedPrincipalCentavos: number;
  feedAsOf: string | null;
  buckets: BucketStat[];
  total: BucketStat;
  dpd90OutstandingCentavos: number;
  vintageCurves: NotAvailable;
  rollRates: NotAvailable;
  nplRatio: NotAvailable;
}

export interface CollectionsReport {
  asOf: string;
  delinquentAccounts: number;
  contactedAccounts: number;
  contactRate: Rate;
  promisesRecorded: number;
  writtenOffCentavos: number;
  recoveredCentavos: number;
  recoveryRate: Rate;
  promiseKeptRate: NotAvailable;
  cureRate: NotAvailable;
}
