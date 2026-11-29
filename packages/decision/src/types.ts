/** Pure decision engine types. Everything the engine needs is in DecisionInputs; nothing is read from the DB or clock. */

export type { BureauReport, FileDepth, KycAmlResult } from '@whitebank/contracts';
import type { BureauReport, FileDepth, KycAmlResult } from '@whitebank/contracts';

export interface DecisionInputs {
  asOfDate: string; // YYYY-MM-DD, the submission date (Asia/Manila)
  application: {
    requestedAmountCentavos: number;
    requestedTenorMonths: number;
  };
  product: {
    code: string; minAmountCentavos: number; autoApproveLimitCentavos: number;
  };
  applicant: {
    birthDate: string;
    employmentYears: number;
    declaredMonthlyIncomeCentavos: number;
    verifiedMonthlyIncomeCentavos: number | null;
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
