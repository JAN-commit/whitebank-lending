/** One role list for the API and the web apps (design D2 of add-loan-ops-supervisor-checker). */
import type { Role } from '@whitebank/shared';
export type { Role };
import type { RuleSetParams } from './decision-math';
export type { RuleSetParams };
export type Channel = 'BRANCH';
export type Status =
  | 'DRAFT' | 'SUBMITTED' | 'PENDING_MANUAL_REVIEW' | 'REFERRED' | 'INFO_REQUESTED' | 'RECOMMENDED' | 'APPROVED' | 'DECLINED'
  | 'READY_FOR_BOOKING' | 'BOOKING_PENDING_CHECK' | 'BOOKING_FAILED' | 'BOOKED' | 'DISBURSED';

export interface User { id: string; email: string; name: string; role: Role; authorityLimitCentavos: number | null }
export interface Product { id: string; code: string; name: string; version: string; minAmountCentavos: number; maxAmountCentavos: number; minTenorMonths: number; maxTenorMonths: number; autoApproveLimitCentavos: number; activeRuleSetVersion: string; indicativeRateBpMonthly?: number }
export interface Applicant {
  id: string; ref: string; fullName: string; firstName?: string | null; middleName?: string | null; lastName?: string | null; cif: string | null; birthDate: string; employer: string; employmentYears: number;
  declaredMonthlyIncomeCentavos: number; verifiedMonthlyIncomeCentavos: number | null; monthlyObligationsCentavos: number;
  existingDefault: boolean; salaryCreditingCustomer: boolean; bureauProfileKey: string;
  /** Seeded demo request and planned outcome; only the customer catalog returns it (change restore-demo-shortcuts). */
  demoHint?: DemoHint | null;
}
export interface DemoHint { purpose?: string; amountCentavos: number; tenorMonths: number; outcome?: 'Auto-approve' | 'Refer' | 'Decline'; reason?: string; expected: string }
export interface Application {
  id: string; ref: string; status: Status; applicantId: string; productId: string; applicant?: Applicant; product?: Product;
  requestedAmountCentavos: number | null; requestedTenorMonths: number | null; purpose: string | null;
  approvedAmountCentavos: number | null; approvedTenorMonths: number | null; approvedRateBpMonthly: number | null;
  createdById: string; createdAt: string; updatedAt: string; submittedAt: string | null;
  ruleSetVersion: string | null; consentGivenAt: string | null;
  channel: Channel; statusChangedAt: string; sla?: Sla | null;
  infoRequest: { documents: string[]; message: string; requestedAt: string; receivedAt: string | null } | null;
  statementAnalysis: { provider: string; months: number; averageMonthlySalaryCentavos: number; salarySource: string; recurringObligationsCentavos: number; bouncedPayments: number; analysedAt: string; flags: string[] } | null;
  consentCreditCheckAt: string | null; consentDataProcessingAt: string | null; consentTermsAt: string | null; consentTermsVersion: string | null; consentChannel: string | null;
}
export interface RuleResult { id: string; name: string; status: 'PASS' | 'FAIL' | 'REFER' | 'NOT_RUN'; value: string }
export interface Reason { code: string; message: string }
export interface Suggestion { action: 'APPROVE' | 'COUNTER_OFFER' | 'DECLINE'; amountCentavos: number | null; tenorMonths: number | null }
export interface DecisionResult {
  engineVersion: string; ruleSetVersion: string; outcome: 'APPROVE' | 'REFER' | 'DECLINE' | 'PENDING_MANUAL_REVIEW';
  score: number | null; grade: string | null; rateBpMonthly: number | null; dtiPct: number;
  ruleResults: RuleResult[]; scoreBreakdown: { factor: string; points: number }[]; reasons: Reason[]; suggestion: Suggestion | null;
}
export interface DecisionRecord {
  id: string; sequence: number; ruleSetVersion: string; engineVersion: string; outcome: DecisionResult['outcome'];
  score: number | null; grade: string | null; inputs: Record<string, unknown> & { kyc: { provider: string; reference: string; identityVerified: boolean; sanctionsMatch: boolean } | null; kycError: string | null; bureau: { provider: string; bureauRef: string; fileDepth: string; tradeLines: number } | null; bureauError: string | null; asOfDate: string };
  result: DecisionResult; createdAt: string;
}
export interface Recommendation { id: string; officerId: string; officerName: string; action: string; amountCentavos: number | null; tenorMonths: number | null; isOverride: boolean; overrideReasonCode: string | null; note: string | null; active: boolean; createdAt: string }
export interface Approval { id: string; approverName: string; action: string; amountCentavos: number | null; limitAtTimeCentavos: number | null; note: string | null; createdAt: string }
export interface Booking { bookingKey: string; status: string; attempts: number; lastError: string | null; preparedByName: string; checkedByName: string | null; preparedById: string }
export interface LoanAccount { coreReference: string; principalCentavos: number; totalInterestCentavos: number; rateBpMonthly: number; tenorMonths: number; bookingDate: string; bookedAt: string }
/** What `POST /applications/:id/booking/confirm` returns (BookingService.summary), plus `replayed` for a stored result. */
export interface BookingResult {
  applicationRef: string; status: Status; replayed: boolean;
  loanAccount: { id: string; coreReference: string; principalCentavos: number; totalInterestCentavos: number; tenorMonths: number; scheduleRows: number };
  disbursement: { externalReference: string; amountCentavos: number } | null;
}
export interface ScheduleRow { installmentNo: number; dueDate: string; principalCentavos: number; interestCentavos: number; totalCentavos: number }
export interface Activity { id: string; actorName: string; actorRole: string; action: string; fromStatus: string | null; toStatus: string | null; details: Record<string, unknown>; createdAt: string }
export interface ChecklistItem { id: string; label: string; passed: boolean; detail: string }
export interface Quote { principalCentavos: number; totalInterestCentavos: number; totalRepayableCentavos: number; regularInstallmentCentavos: number; lastInstallmentCentavos: number; tenorMonths: number; rateBpMonthly: number; effectiveRatePctMonthly: number }
export interface CaseDetail {
  application: Application & { applicant: Applicant; product: Product };
  preBookingChecklist: ChecklistItem[] | null;
  decisions: DecisionRecord[]; latestDecision: DecisionRecord | null;
  /** Parameters of each rule set version the decisions used, for the "how it was computed" view. */
  ruleSets: Record<string, RuleSetParams>;
  recommendations: Recommendation[]; approvals: Approval[]; booking: Booking | null;
  loanAccount: LoanAccount | null; schedule: ScheduleRow[];
  scheduleTotals: { principalCentavos: number; interestCentavos: number; totalCentavos: number } | null;
  disbursement: { externalReference: string; amountCentavos: number; destination: string; disbursedAt: string } | null;
  activities: Activity[];
  documents: { id: string; kind: string; title: string; source: 'GENERATED' | 'BORROWER_UPLOAD'; sha256: string; signatureRef: string | null; createdAt: string }[];
}

/** Time left in the current status (API sla.ts, version SLA-1). */
export interface Sla { version: string; targetHours: number; startedAt: string; dueAt: string; hoursLeft: number; state: 'OK' | 'WARN' | 'BREACHED' }
