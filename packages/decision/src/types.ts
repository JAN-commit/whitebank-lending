/** Pure decision engine types. Everything the engine needs is in DecisionInputs; nothing is read from the DB or clock. */

export type { BureauReport, FileDepth, KycAmlResult } from '@whitebank/contracts';
import type { BureauReport, FileDepth, KycAmlResult } from '@whitebank/contracts';

/** F3: which income the officer chose after a payslip mismatch. */
export type IncomeBasis = 'VERIFIED' | 'DECLARED';
/** F3: where the verified income came from (the payslip scan when it read an income above zero, else the record). */
export type VerifiedIncomeSource = 'PAYSLIP_SCAN' | 'APPLICANT_RECORD';
/** F5: amortizing pricing at a fixed annual rate in basis points a year (ADR-001 R3a). */
export interface SecuredPricing {
  method: 'AMORTIZING';
  annualRateBp: number;
}

/**
 * engine-1.2.0 added the optional fields below (design D3). They are optional so an engine-1.1.0 record, stored without
 * them, still replays with the same result.
 */
export interface DecisionInputs {
  asOfDate: string; // YYYY-MM-DD, the submission date (Asia/Manila)
  application: {
    requestedAmountCentavos: number;
    requestedTenorMonths: number;
    /** F3: officer kept the declared income after a payslip mismatch. Absent = use verified if known. */
    incomeBasis?: IncomeBasis;
  };
  product: {
    code: string; minAmountCentavos: number; autoApproveLimitCentavos: number;
    /** F5: secured loans always go to the credit committee. Absent = unsecured. */
    secured?: boolean;
    /** F5: amortizing pricing (home loans). Absent = add-on rate by grade. */
    pricing?: SecuredPricing;
  };
  applicant: {
    birthDate: string;
    employmentYears: number;
    declaredMonthlyIncomeCentavos: number;
    verifiedMonthlyIncomeCentavos: number | null;
    /** F3: source of the verified income (audit; stored in the inputs). Absent in older records. */
    verifiedIncomeSource?: VerifiedIncomeSource;
    monthlyObligationsCentavos: number;
    existingDefault: boolean;
    salaryCreditingCustomer: boolean;
  };
  /** KYC and AML screening; null means the call failed (outage or timeout). */
  kyc: KycAmlResult | null;
  kycError: string | null;
  /** null means the bureau call failed (outage or timeout). */
  bureau: BureauReport | null;
  bureauError: string | null;
}

export interface RuleSetConfig {
  version: string;
  scorecardVersion: string;
  knockouts: { minAge: number; maxAge: number; maxDtiPct: number };
  referral: { dtiReferPct: number; incomeMismatchPct: number };
  bands: { approveMin: number; declineBelow: number };
  grades: { A: number; B: number }; // score >= A -> A, >= B -> B, else C
  rateBpByGrade: { A: number; B: number; C: number };
  /** Rate used to estimate the new installment for DTI before the grade is known (conservative). */
  affordabilityRateBp: number;
  thinFileCapCentavos: number;
  suggestionRoundingCentavos: number;
  scorecard: {
    base: number;
    fileDepth: Record<FileDepth, number>;
    delinquencies: { zero: number; one: number; twoPlus: number };
    utilization: { under30: number; under60: number; atLeast60: number; unknown: number };
    dti: { under20: number; under30: number; under40: number; atLeast40: number };
    employment: { atLeast5: number; atLeast2: number; under2: number };
    salaryCreditingCustomer: number;
  };
}

export type RuleResultStatus = 'PASS' | 'FAIL' | 'REFER' | 'NOT_RUN';

export interface RuleResult {
  id: string;
  name: string;
  status: RuleResultStatus;
  value: string;
}

export interface Reason {
  code: string;
  message: string;
}

export type Outcome = 'APPROVE' | 'REFER' | 'DECLINE' | 'PENDING_MANUAL_REVIEW';

export interface Suggestion {
  action: 'APPROVE' | 'COUNTER_OFFER' | 'DECLINE';
  amountCentavos: number | null;
  tenorMonths: number | null;
}

export interface DecisionResult {
  engineVersion: string;
  ruleSetVersion: string;
  outcome: Outcome;
  score: number | null;
  grade: 'A' | 'B' | 'C' | null;
  rateBpMonthly: number | null;
  dtiPct: number; // one decimal, e.g. 26.3
  ruleResults: RuleResult[];
  scoreBreakdown: { factor: string; points: number }[];
  reasons: Reason[];
  suggestion: Suggestion | null;
}

/** F8, PRD 7.5: LIVE decides automatically; SHADOW and OFF send every case that is not a knockout to a person. */
export type AutomationMode = 'LIVE' | 'SHADOW' | 'OFF';
export const AUTOMATION_MODES: readonly AutomationMode[] = ['LIVE', 'SHADOW', 'OFF'];
export interface Automation {
  mode: AutomationMode;
  killSwitch: boolean;
}
export type RoutedStatus = 'APPROVED' | 'REFERRED' | 'DECLINED' | 'PENDING_MANUAL_REVIEW';
/** Where the decision sent the case, stored with the decision record. `reason` is null when routing changed nothing. */
export interface Routing extends Automation {
  status: RoutedStatus;
  reason: string | null;
}

/** F8 harness: one past case re-decided from its stored inputs under a candidate rule set. */
export interface HarnessCase {
  applicationId: string;
  ref: string;
  applicantName: string;
  inputs: DecisionInputs;
  before: Pick<DecisionResult, 'outcome' | 'score' | 'ruleSetVersion'>;
}
export interface HarnessRow {
  applicationId: string;
  ref: string;
  applicantName: string;
  beforeVersion: string;
  beforeOutcome: Outcome;
  afterOutcome: Outcome;
  beforeScore: number | null;
  afterScore: number | null;
}
export interface HarnessReport {
  candidateVersion: string;
  total: number;
  changed: number;
  before: Record<Outcome, number>;
  after: Record<Outcome, number>;
  /** Changed rows first. */
  rows: HarnessRow[];
}
