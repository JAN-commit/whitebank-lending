import { Transform } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';

export class CreateApplicationDto {
  @IsUUID() applicantId: string;
  @IsUUID() productId: string;
  @IsOptional() @IsInt() @Min(1) @Max(1_000_000_000_00) requestedAmountCentavos?: number;
  @IsOptional() @IsInt() @Min(1) @Max(600) requestedTenorMonths?: number;
  @IsOptional() @IsString() @MaxLength(200) purpose?: string;
  /** Borrower consents, recorded by the officer for assisted intake (LND-INT-006). See consent.ts. */
  @IsOptional() @IsBoolean() consentCreditCheck?: boolean;
  @IsOptional() @IsBoolean() consentDataProcessing?: boolean;
  @IsOptional() @IsBoolean() consentTerms?: boolean;
}

/** F3: the document to scan with OCR (simulated) on a draft. */
export class ScanDto {
  @IsIn(['GOVERNMENT_ID', 'PAYSLIP']) document: 'GOVERNMENT_ID' | 'PAYSLIP';
}

export class UpdateApplicationDto {
  /** F3: which income to use after a payslip mismatch. */
  @IsOptional() @IsIn(['VERIFIED', 'DECLARED']) incomeChoice?: 'VERIFIED' | 'DECLARED';
  @IsOptional() @IsInt() @Min(1) @Max(1_000_000_000_00) requestedAmountCentavos?: number;
  @IsOptional() @IsInt() @Min(1) @Max(600) requestedTenorMonths?: number;
  @IsOptional() @IsString() @MaxLength(200) purpose?: string;
  @IsOptional() @IsBoolean() consentCreditCheck?: boolean;
  @IsOptional() @IsBoolean() consentDataProcessing?: boolean;
  @IsOptional() @IsBoolean() consentTerms?: boolean;
}

export { ASSISTED_CHANNEL, CONSENT_TERMS_VERSION } from './consent';

export const OVERRIDE_REASON_CODES = [
  'OVR_INCOME_VERIFIED', // income confirmed from documents (e.g. bank statements)
  'OVR_STRONG_RELATIONSHIP', // long, good customer relationship
  'OVR_AFFORDABILITY_REVIEWED', // manual affordability review supports different terms
  'OVR_POLICY_EXCEPTION', // documented policy exception
  'OVR_RISK_CONCERN', // officer sees risk the engine did not
] as const;

export class InfoRequestDto {
  @IsArray() @ArrayNotEmpty() @IsIn(['BANK_STATEMENTS_3M', 'PAYSLIPS_2M', 'CERTIFICATE_OF_EMPLOYMENT'], { each: true }) documents: ('BANK_STATEMENTS_3M' | 'PAYSLIPS_2M' | 'CERTIFICATE_OF_EMPLOYMENT')[];
  /** Trimmed first, so a message of only spaces is rejected (the length counts real text). */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) @IsString() @Length(5, 500) message: string;
}

export class RecommendDto {
  @IsIn(['APPROVE', 'DECLINE', 'COUNTER_OFFER']) action: 'APPROVE' | 'DECLINE' | 'COUNTER_OFFER';
  @IsOptional() @IsInt() @Min(1) amountCentavos?: number;
  @IsOptional() @IsInt() @Min(1) tenorMonths?: number;
  @IsOptional() @IsIn(OVERRIDE_REASON_CODES as unknown as string[]) overrideReasonCode?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class ApprovalDto {
  @IsIn(['APPROVE', 'DECLINE', 'RETURN']) action: 'APPROVE' | 'DECLINE' | 'RETURN';
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class IdempotencyHeader {
  @IsString() @Length(8, 128) key: string;
}
