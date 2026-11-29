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

/** KYC and AML screening (identity check and sanctions or watchlist screening). Same subject as the bureau. */
export interface KycAmlPort {
  screen(subject: BureauSubject): Promise<KycAmlResult>;
}

export interface CreateLoanRequest {
  idempotencyKey: string;
  applicationRef: string;
  borrowerName: string;
  principalCentavos: number;
  rateBpMonthly: number;
  tenorMonths: number;
  bookingDate: string;
}
export interface CreateLoanResponse {
  coreReference: string;
  totalInterestCentavos: number;
  schedule: ScheduleRow[];
  /** true when core already had a loan for this key (a retry), so nothing new was created. */
  alreadyExisted: boolean;
}
export interface QuoteRequest {
  principalCentavos: number;
  rateBpMonthly: number;
  tenorMonths: number;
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

export const CREDIT_BUREAU = Symbol('CREDIT_BUREAU');
export const KYC_AML = Symbol('KYC_AML');
export const CORE_BANKING = Symbol('CORE_BANKING');
export const DISBURSEMENT = Symbol('DISBURSEMENT');
export const E_SIGNATURE = Symbol('E_SIGNATURE');
export const STATEMENT_ANALYSIS = Symbol('STATEMENT_ANALYSIS');

