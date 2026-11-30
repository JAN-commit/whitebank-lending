/**
 * Ports for external services. The workflow and decision logic depend only on these interfaces; the
 * simulated adapters in this folder can be swapped for real providers without touching that logic.
 */
import { BureauReport, KycAmlResult } from './bureau';
import { ScheduleRow } from '@whitebank/shared';

/** Display names for messages users read. */
export const SERVICE_LABEL: Record<string, string> = {
  credit_bureau: 'The credit bureau',
  kyc_aml: 'The KYC and AML screening service',
  core_banking: 'Core banking',
  disbursement: 'The disbursement service',
  e_signature: 'The e-signature service',
  statement_analysis: 'The bank statement analysis service',
  ocr: 'The document reader',
  appraisal: 'The property appraisal service',
  delinquency_feed: 'The core banking delinquency feed',
  core_servicing: 'Core banking servicing',
};

export class ExternalServiceError extends Error {
  constructor(
    public readonly service: string,
    public readonly kind: 'outage' | 'timeout',
    message: string,
  ) {
    super(message);
  }
}

export interface BureauSubject {
  applicantRef: string;
  fullName: string;
  birthDate: string;
  /** Synthetic lookup key standing in for real identifiers (TIN, etc.). */
  bureauProfileKey: string;
}
export interface CreditBureauPort {
  fetchReport(subject: BureauSubject): Promise<BureauReport>;
}

/** An AML escalation sent to the AML provider after Compliance reviewed it (PRD F6, design D4). */
export interface AmlEscalationExport {
  escalationId: string;
  applicationRef: string;
  /** Reason codes and the screening reference only. No customer name or contact details leave in logs. */
  matchSummary: string;
  note: string;
}

/**
 * KYC and AML screening (identity check and sanctions or watchlist screening). Same subject as the bureau.
 * `exportEscalation` files a reviewed escalation with the same simulated AML provider (shares the `kyc_aml` toggle,
 * design D4). Idempotent per escalation: exporting the same escalation again returns the same reference.
 */
export interface KycAmlPort {
  screen(subject: BureauSubject): Promise<KycAmlResult>;
  exportEscalation(req: AmlEscalationExport): Promise<{ reference: string }>;
}

export interface CreateLoanRequest {
  idempotencyKey: string;
  applicationRef: string;
  borrowerName: string;
  principalCentavos: number;
  rateBpMonthly: number;
  tenorMonths: number;
  bookingDate: string;
  /**
   * ADR-001 R3/R3a: ADD_ON (default) uses rateBpMonthly; AMORTIZING uses annualRateBp with rateBpMonthly 0. Core refuses
   * a method that does not match the rate given, so a missing rate cannot silently book 0% interest.
   */
  pricingMethod?: PricingMethod;
  annualRateBp?: number;
}
export interface CreateLoanResponse {
  coreReference: string;
  totalInterestCentavos: number;
  schedule: ScheduleRow[];
  /** true when core already had a loan for this key (a retry), so nothing new was created. */
  alreadyExisted: boolean;
}
export type PricingMethod = 'ADD_ON' | 'AMORTIZING';
export interface QuoteRequest {
  principalCentavos: number;
  rateBpMonthly: number;
  tenorMonths: number;
  /** Default ADD_ON. AMORTIZING (secured loans) uses annualRateBp. */
  pricingMethod?: PricingMethod;
  annualRateBp?: number;
}
/** Core's repayment calculation (PRD P2: lending asks core for figures so the offer matches what gets booked). */
export interface QuoteResponse {
  principalCentavos: number;
  totalInterestCentavos: number;
  totalRepayableCentavos: number;
  regularInstallmentCentavos: number;
  lastInstallmentCentavos: number;
  tenorMonths: number;
  rateBpMonthly: number;
  annualRateBp?: number;
  /** Effective interest rate per month (IRR of the cash flows), percent, 4 decimals. Indicative, for disclosure. */
  effectiveRatePctMonthly: number;
}
export interface CoreBankingPort {
  createLoan(req: CreateLoanRequest): Promise<CreateLoanResponse>;
  quote(req: QuoteRequest): Promise<QuoteResponse>;
}

export interface DisburseRequest {
  idempotencyKey: string;
  coreReference: string;
  amountCentavos: number;
  destination: string;
}
export interface DisbursementPort {
  disburse(req: DisburseRequest): Promise<{ externalReference: string; alreadyExisted: boolean }>;
}

export interface ESignaturePort {
  /** Simulates the borrower signing the loan agreement. Returns an envelope reference. */
  recordSignature(req: { applicationRef: string; signerName: string; amountCentavos: number; tenorMonths: number }): Promise<{ envelopeRef: string }>;
}

/** Bank statement analysis (PRD LND-DOC, F2): confirms salary and recurring obligations from uploaded statements. */
export interface StatementAnalysisPort {
  analyse(req: { applicantRef: string; months: number }): Promise<{ provider: string; months: number; averageMonthlySalaryCentavos: number; salarySource: string; recurringObligationsCentavos: number; bouncedPayments: number; flags: string[] }>;
}

/** A document sent to the simulated OCR service (real upload stays deferred: name and declared size only). */
export interface OcrDocument {
  fileName: string;
  sizeBytes: number;
}
/** What OCR read from an emailed application bundle. `applicantRef` is the customer it was matched to. */
export interface OcrExtraction {
  provider: string;
  applicantRef: string;
  requestedAmountCentavos: number;
  requestedTenorMonths: number;
  purpose: string;
  fields: { name: string; value: string; confidencePct: number }[];
  /** Things staff must check before submitting (low-confidence or missing items). */
  flags: string[];
}
export type ScanDocument = 'GOVERNMENT_ID' | 'PAYSLIP';
/** A document scanned at the branch for a known customer (PRD F3). */
export interface ScanRequest {
  applicantRef: string;
  document: ScanDocument;
}
export interface ScanResult {
  provider: string;
  fields: { name: string; value: string }[];
  /** PAYSLIP only: monthly income read from the payslip; null when it could not be read (or for an ID). */
  incomeCentavos: number | null;
}
/** A synthetic file the simulated upload picker offers. */
export interface OcrSampleFile {
  fileName: string;
  sizeBytes: number;
  description: string;
}
/** Simulated OCR (PRD F3 branch scan, F4 partner intake). */
export interface OcrPort {
  /** Static list for the upload picker. Not a call to the provider, so the outage/timeout toggle does not apply. */
  sampleFiles(): readonly OcrSampleFile[];
  /** An emailed bundle: one extraction. A sender that matches no customer is refused by the reader. */
  extract(doc: OcrDocument): Promise<OcrExtraction>;
  /** A partner spreadsheet: one extraction per row (row = spreadsheet row number). */
  extractRows(doc: OcrDocument): Promise<(OcrExtraction & { row: number })[]>;
  scan(req: ScanRequest): Promise<ScanResult>;
}

/** A synthetic property the simulated appraiser knows (value withheld until appraisal). */
export interface SampleProperty {
  titleNo: string;
  type: string;
  description: string;
  developerAccount: string;
}
/** Property appraisal (PRD COL, F5). */
export interface AppraisalPort {
  /** Static list for the capture form. Not a call to the provider, so the outage/timeout toggle does not apply. */
  sampleProperties(): SampleProperty[];
  appraise(req: { collateralRef: string; titleNo: string; description: string }): Promise<{ valueCentavos: number; appraiser: string; reference: string }>;
}

/** One delinquent serviced loan as reported by core banking's daily delinquency feed (PRD LND-CLX-001). */
export interface DelinquentLoan {
  loanNo: string;
  borrowerName: string;
  productCode: 'PL' | 'SL';
  principalCentavos: number;
  outstandingCentavos: number;
  overdueCentavos: number;
  daysPastDue: number;
  phoneMasked: string;
  /** Collection strategy assigned by bucket, product and risk (LND-CLX-002). */
  strategy: string;
  nextAction: string;
  /** Contacts and automated reminders made before this feed, oldest first. */
  history: DelinquencyHistoryItem[];
}
export interface DelinquencyHistoryItem {
  at: string;
  channel: 'SMS' | 'EMAIL' | 'CALL' | 'FIELD_VISIT';
  text: string;
  by: string;
  automated: boolean;
  promise?: { amountCentavos: number; promisedDate: string };
}
export interface DelinquencyFeed {
  feedRef: string;
  asOfDate: string;
  generatedAt: string;
  loans: DelinquentLoan[];
}
export interface DelinquencyFeedPort {
  /** The delinquency feed core produces for one business day (YYYY-MM-DD, Asia/Manila). */
  fetchDaily(asOfDate: string): Promise<DelinquencyFeed>;
}

export interface BookRestructureRequest {
  idempotencyKey: string;
  loanNo: string;
  outstandingCentavos: number;
  newTenorMonths: number;
  holidayMonths: number;
  startDate: string;
}
export interface BookRestructureResponse {
  coreReference: string;
  regularInstallmentCentavos: number;
  lastInstallmentCentavos: number;
  firstDueDate: string;
  alreadyExisted: boolean;
}
export interface BookWriteOffRequest {
  idempotencyKey: string;
  loanNo: string;
  amountCentavos: number;
}
/** Core banking servicing changes for collections (LND-CLX-005, LND-CLX-008). Idempotent by key, like createLoan. */
export interface CoreServicingPort {
  bookRestructure(req: BookRestructureRequest): Promise<BookRestructureResponse>;
  bookWriteOff(req: BookWriteOffRequest): Promise<{ coreReference: string; alreadyExisted: boolean }>;
}

export const CREDIT_BUREAU = Symbol('CREDIT_BUREAU');
export const KYC_AML = Symbol('KYC_AML');
export const CORE_BANKING = Symbol('CORE_BANKING');
export const DISBURSEMENT = Symbol('DISBURSEMENT');
export const E_SIGNATURE = Symbol('E_SIGNATURE');
export const STATEMENT_ANALYSIS = Symbol('STATEMENT_ANALYSIS');
export const OCR = Symbol('OCR');
export const APPRAISAL = Symbol('APPRAISAL');
export const DELINQUENCY_FEED = Symbol('DELINQUENCY_FEED');
export const CORE_SERVICING = Symbol('CORE_SERVICING');

