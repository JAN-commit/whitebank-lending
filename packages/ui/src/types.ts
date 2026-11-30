/** One role list for the API and the web apps (@whitebank/shared, PRD 4.1 roles in scope). */
import type { Role } from '@whitebank/shared';
export type { Role };
import type { RuleSetParams } from './decision-math';
export type { RuleSetParams };
export type Channel = 'BRANCH' | 'EMAIL_INTAKE';
export type Status =
  | 'DRAFT' | 'SUBMITTED' | 'PENDING_MANUAL_REVIEW' | 'REFERRED' | 'INFO_REQUESTED' | 'RECOMMENDED' | 'APPROVED' | 'DECLINED'
  | 'READY_FOR_BOOKING' | 'BOOKING_PENDING_CHECK' | 'BOOKING_FAILED' | 'BOOKED' | 'DISBURSED';

export interface User { id: string; email: string; name: string; role: Role; authorityLimitCentavos: number | null }
export interface Product { id: string; code: string; name: string; version: string; minAmountCentavos: number; maxAmountCentavos: number; minTenorMonths: number; maxTenorMonths: number; autoApproveLimitCentavos: number; activeRuleSetVersion: string; indicativeRateBpMonthly?: number;
  /** F5 (restore-full-scope): secured home loan pricing and LTV. Absent or false on the personal loan. */
  secured?: boolean; pricingMethod?: 'ADD_ON' | 'AMORTIZING'; annualRateBp?: number | null; ltvLimitPct?: number | null }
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
  /** Restored flows (restore-full-scope): F4 intake source, F3 scans and income choice, F5 annual rate and committee. */
  intakeSource?: IntakeSource | null; documentScans?: DocumentScans | null; incomeChoice?: 'VERIFIED' | 'DECLARED' | null;
  approvedAnnualRateBp?: number | null; committeeResolution?: CommitteeResolution | null;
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
  /** F8: where automation sent the case. Null on records stored before routing existed (counts as LIVE). */
  routing?: DecisionRouting | null;
}
export interface DecisionRouting { mode: 'LIVE' | 'SHADOW' | 'OFF'; killSwitch: boolean; status: string; reason: string | null }
export interface Recommendation { id: string; officerId: string; officerName: string; action: string; amountCentavos: number | null; tenorMonths: number | null; isOverride: boolean; overrideReasonCode: string | null; note: string | null; active: boolean; createdAt: string }
export interface Approval { id: string; approverName: string; action: string; amountCentavos: number | null; limitAtTimeCentavos: number | null; note: string | null; createdAt: string }
export interface Booking { bookingKey: string; status: string; attempts: number; lastError: string | null; preparedByName: string; checkedByName: string | null; preparedById: string }
/** `rateBpMonthly` is null and `rateBpAnnual` set for an amortizing (secured) loan, ADR-001 R3a. */
export interface LoanAccount { coreReference: string; principalCentavos: number; totalInterestCentavos: number; rateBpMonthly: number | null; rateBpAnnual?: number | null; tenorMonths: number; bookingDate: string; bookedAt: string }
/** What `POST /applications/:id/booking/confirm` returns (BookingService.summary), plus `replayed` for a stored result. */
export interface BookingResult {
  applicationRef: string; status: Status; replayed: boolean;
  loanAccount: { id: string; coreReference: string; principalCentavos: number; totalInterestCentavos: number; tenorMonths: number; scheduleRows: number };
  disbursement: { externalReference: string; amountCentavos: number } | null;
}
export interface ScheduleRow { installmentNo: number; dueDate: string; principalCentavos: number; interestCentavos: number; totalCentavos: number }
export interface Activity { id: string; actorName: string; actorRole: string; action: string; fromStatus: string | null; toStatus: string | null; details: Record<string, unknown>; createdAt: string }
export interface ChecklistItem { id: string; label: string; passed: boolean; detail: string }
export interface Quote { principalCentavos: number; totalInterestCentavos: number; totalRepayableCentavos: number; regularInstallmentCentavos: number; lastInstallmentCentavos: number; tenorMonths: number; rateBpMonthly: number; effectiveRatePctMonthly: number; annualRateBp?: number }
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
  documents: { id: string; kind: string; title: string; source: DocumentSource; sha256: string; signatureRef: string | null; createdAt: string }[];
  /** F5: collateral and committee votes of a secured case; F6: the AML escalation of a sanctions decline. */
  collateral?: Collateral | null;
  committee?: { quorum: number; votes: CommitteeVote[] } | null;
  amlEscalation?: AmlEscalation | null;
}
export type DocumentSource = 'GENERATED' | 'BORROWER_UPLOAD' | 'OCR_SCAN' | 'EMAIL_INTAKE';

/** Time left in the current status (API sla.ts, version SLA-1). */
export interface Sla { version: string; targetHours: number; startedAt: string; dueAt: string; hoursLeft: number; state: 'OK' | 'WARN' | 'BREACHED' }

// Restored flows (change restore-full-scope). Field names follow the API entities in packages/base/src.
export interface IntakeSource { fileName: string; sizeBytes: number; provider: string; fields: { name: string; value: string; confidencePct: number }[]; flags: string[]; extractedAt: string }
export interface DocumentScans {
  GOVERNMENT_ID?: { scannedAt: string; fields: { name: string; value: string }[] };
  PAYSLIP?: { scannedAt: string; fields: { name: string; value: string }[]; incomeCentavos: number | null };
}
export interface CommitteeResolution { outcome: 'APPROVED' | 'DECLINED'; approve: number; decline: number; quorum: number; conditions: string[]; resolvedAt: string; conditionsMetAt: string | null }
export interface Collateral {
  ref: string; type: string; description: string; titleNo: string; ownerName: string; developerAccount: string | null;
  appraisedValueCentavos: number | null; appraiser: string | null; appraisalRef: string | null; appraisedAt: string | null;
  /** LTV in tenths of a percent (804 = 80.4%); the limit in whole percent. */
  ltvPermille: number | null; ltvLimitPct: number | null;
  lienStatus: 'PENDING' | 'REGISTERED'; lienRef: string | null; fireInsurance: 'PENDING' | 'ASSIGNED'; mriInsurance: 'PENDING' | 'ASSIGNED';
}
export type CommitteeVoteChoice = 'APPROVE' | 'APPROVE_WITH_CONDITIONS' | 'DECLINE';
export interface CommitteeVote { id: string; approverId: string; approverName: string; vote: CommitteeVoteChoice; conditions: string | null; note: string | null; createdAt: string }
export interface AmlEscalation { id: string; applicationId: string; status: 'OPEN' | 'EXPORTED'; matchSummary: string; openedAt: string; reviewedByName: string | null; reviewedAt: string | null; reviewNote: string | null; exportReference: string | null }

export type RuleSetStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'SUPERSEDED';
export type AutomationMode = 'LIVE' | 'SHADOW' | 'OFF';
export interface AutomationSetting { productCode: string; mode: AutomationMode; killSwitch: boolean; reason: string | null; updatedByName: string | null; updatedAt: string }
export interface ConfigActivity { id: string; actorName: string; actorRole: string; action: string; subject: string; details: Record<string, unknown>; createdAt: string }

export type DpdBucket = 'Current' | '1-30' | '31-60' | '61-90' | '90+';
export type CollectionStatus = 'DELINQUENT' | 'RESTRUCTURED' | 'WRITTEN_OFF';
export type RestructureStatus = 'REQUESTED' | 'PROPOSED' | 'BOOKED' | 'REJECTED';
export type WriteOffStatus = 'RECOMMENDED' | 'WRITTEN_OFF' | 'REJECTED';

// Reports (PRD LND-RPT-001 to 005). Rates are tenths of a percent (607 = 60.7%) or null; money is centavos; hours are
// tenths of an hour.
export type Rate = number | null;
export interface NotAvailable { available: false; reason: string }
export interface FunnelRow { channel: Channel | null; productCode: string | null; productName: string | null; started: number; submitted: number; approved: number; declined: number; booked: number; submitToBookedRate: Rate }
export interface FunnelReport { asOf: string; rows: FunnelRow[]; total: FunnelRow }
export interface StageStat { status: Status; completed: number; avgHoursTenths: number | null; targetHours: number | null; withinTarget: number | null; withinTargetRate: Rate }
export interface GroupStat { key: string; team: string; completed: number; avgHoursTenths: number | null; withSla: number; withinTarget: number; withinTargetRate: Rate }
export interface TurnaroundReport { asOf: string; byStage: StageStat[]; byTeam: GroupStat[]; byUser: GroupStat[]; openPastSla: { status: Status; count: number }[] }
export interface CodeCount { code: string; count: number }
export interface DecisionMixReport {
  asOf: string; decided: number; autoApprove: number; autoDecline: number; referredByEngine: number; referredByAutomation: number; pendingManualReview: number;
  routeShares: { autoApprove: Rate; autoDecline: Rate; referredByEngine: Rate; referredByAutomation: Rate; pendingManualReview: Rate };
  straightThroughRate: Rate; withRecommendation: number; overridden: number; overrideRate: Rate; reasonCodes: CodeCount[]; overrideReasons: CodeCount[]; autoApprovedPerformance: NotAvailable;
}
export interface BucketStat { bucket: string; accounts: number; outstandingCentavos: number }
export interface PortfolioReport {
  asOf: string; bookedCount: number; bookedPrincipalCentavos: number; feedAsOf: string | null; buckets: BucketStat[]; total: BucketStat; dpd90OutstandingCentavos: number;
  vintageCurves: NotAvailable; rollRates: NotAvailable; nplRatio: NotAvailable;
}
export interface CollectionsReport {
  asOf: string; delinquentAccounts: number; contactedAccounts: number; contactRate: Rate; promisesRecorded: number; writtenOffCentavos: number; recoveredCentavos: number; recoveryRate: Rate;
  promiseKeptRate: NotAvailable; cureRate: NotAvailable;
}
