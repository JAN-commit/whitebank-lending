import { Column, CreateDateColumn, Entity, ManyToOne, JoinColumn, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';
import { Applicant } from '../catalog/applicant.entity';
import { Product } from '../catalog/product.entity';

export const APPLICATION_STATUSES = [
  'DRAFT', 'SUBMITTED', 'PENDING_MANUAL_REVIEW', 'REFERRED', 'INFO_REQUESTED', 'RECOMMENDED', 'APPROVED', 'DECLINED',
  'READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED', 'DISBURSED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Where the application came from. BRANCH = staff-assisted capture; EMAIL_INTAKE = partner spreadsheet or email (F4). */
export const CHANNELS = ['BRANCH', 'EMAIL_INTAKE'] as const;
export type Channel = (typeof CHANNELS)[number];

/** F3: documents scanned with OCR on a draft. PAYSLIP carries the income read from the payslip (null = unreadable). */
export const SCAN_DOCUMENTS = ['GOVERNMENT_ID', 'PAYSLIP'] as const;
export type ScannedDocument = (typeof SCAN_DOCUMENTS)[number];
export interface DocumentScans {
  GOVERNMENT_ID?: { scannedAt: string; fields: { name: string; value: string }[] };
  PAYSLIP?: { scannedAt: string; fields: { name: string; value: string }[]; incomeCentavos: number | null };
}
/** F3: which income the officer confirmed after a payslip mismatch: the payslip (verified) or the declared figure. */
export const INCOME_CHOICES = ['VERIFIED', 'DECLARED'] as const;
export type IncomeChoice = (typeof INCOME_CHOICES)[number];

/** F4: what the (simulated) OCR read from an intake file, kept for audit and shown on the intake screen. */
export interface IntakeSource {
  fileName: string;
  sizeBytes: number;
  provider: string;
  fields: { name: string; value: string; confidencePct: number }[];
  flags: string[];
  extractedAt: string;
}

/** F5: the credit committee outcome (three votes, majority) and when loan ops confirmed the conditions were met. */
export interface CommitteeResolution {
  outcome: 'APPROVED' | 'DECLINED'; approve: number; decline: number; quorum: number; conditions: string[];
  resolvedAt: string; conditionsMetAt: string | null; conditionsMetById: string | null; conditionsNote: string | null;
}

/** F2: documents the officer asked the borrower for (the request appears in the borrower's app, simulated). */
export interface InfoRequest { documents: string[]; message: string; requestedAt: string; requestedById: string; receivedAt: string | null }
/** F2: what bank statement analysis found (simulated provider). */
export interface StatementAnalysis {
  provider: string; months: number; averageMonthlySalaryCentavos: number; salarySource: string;
  recurringObligationsCentavos: number; bouncedPayments: number; analysedAt: string; flags: string[];
}


@Entity('applications')
export class Application {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) ref: string;
  @Column({ name: 'applicant_id', type: 'uuid' }) applicantId: string;
  @ManyToOne(() => Applicant) @JoinColumn({ name: 'applicant_id' }) applicant?: Applicant;
  @Column({ name: 'product_id', type: 'uuid' }) productId: string;
  @ManyToOne(() => Product) @JoinColumn({ name: 'product_id' }) product?: Product;
  @Column({ name: 'requested_amount_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) requestedAmountCentavos: number | null;
  @Column({ name: 'requested_tenor_months', type: 'int', nullable: true }) requestedTenorMonths: number | null;
  @Column({ type: 'varchar', nullable: true }) purpose: string | null;
  @Column({ type: 'varchar', default: 'DRAFT' }) status: ApplicationStatus;
  /** When the current status started; the SLA timer runs from here (see sla.ts). */
  @Column({ name: 'status_changed_at', type: 'timestamptz', default: () => 'now()' }) statusChangedAt: Date;
  @Column({ type: 'varchar', default: 'BRANCH' }) channel: Channel;
  @Column({ name: 'info_request', type: 'jsonb', nullable: true }) infoRequest: InfoRequest | null;
  @Column({ name: 'statement_analysis', type: 'jsonb', nullable: true }) statementAnalysis: StatementAnalysis | null;
  @Column({ name: 'approved_amount_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) approvedAmountCentavos: number | null;
  @Column({ name: 'approved_tenor_months', type: 'int', nullable: true }) approvedTenorMonths: number | null;
  @Column({ name: 'approved_rate_bp_monthly', type: 'int', nullable: true }) approvedRateBpMonthly: number | null;
  /** F5: fixed annual rate of an approved amortizing (secured) loan, basis points a year (ADR-001 R3a). */
  @Column({ name: 'approved_annual_rate_bp', type: 'int', nullable: true }) approvedAnnualRateBp: number | null;
  /** F5: credit committee outcome on a secured case. */
  @Column({ name: 'committee_resolution', type: 'jsonb', nullable: true }) committeeResolution: CommitteeResolution | null;
  /** F4: what OCR read from the intake file this draft came from. */
  @Column({ name: 'intake_source', type: 'jsonb', nullable: true }) intakeSource: IntakeSource | null;
  /** F3: ID and payslip scans on the draft. */
  @Column({ name: 'document_scans', type: 'jsonb', nullable: true }) documentScans: DocumentScans | null;
  /** F3: the officer's income choice after a payslip mismatch; cleared by a new payslip scan. */
  @Column({ name: 'income_choice', type: 'varchar', nullable: true }) incomeChoice: IncomeChoice | null;
  /** Rule set pinned at submission (LND-PC-006): later rule changes do not affect this case. */
  @Column({ name: 'rule_set_version', type: 'varchar', nullable: true }) ruleSetVersion: string | null;
  /** Consents (LND-INT-006), each with its own time. consentGivenAt = when all three were on record, else null. */
  @Column({ name: 'consent_credit_check_at', type: 'timestamptz', nullable: true }) consentCreditCheckAt: Date | null;
  @Column({ name: 'consent_data_processing_at', type: 'timestamptz', nullable: true }) consentDataProcessingAt: Date | null;
  @Column({ name: 'consent_terms_at', type: 'timestamptz', nullable: true }) consentTermsAt: Date | null;
  @Column({ name: 'consent_given_at', type: 'timestamptz', nullable: true }) consentGivenAt: Date | null;
  @Column({ name: 'consent_terms_version', type: 'varchar', nullable: true }) consentTermsVersion: string | null;
  @Column({ name: 'consent_channel', type: 'varchar', nullable: true }) consentChannel: string | null;
  @Column({ name: 'created_by_id', type: 'uuid' }) createdById: string;
  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true }) submittedAt: Date | null;
  @Column({ name: 'recommended_at', type: 'timestamptz', nullable: true }) recommendedAt: Date | null;
  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true }) approvedAt: Date | null;
  @VersionColumn() version: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}
