import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

/** Synthetic applicant. The default flag stands in for credit history; sanctions come from the KYC and AML screening. */
@Entity('applicants')
export class Applicant {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) ref: string;
  @Column({ name: 'full_name' }) fullName: string;
  /** Name parts as core keeps them (migration ApplicantNameParts). `fullName` stays the display name. */
  @Column({ name: 'first_name', type: 'varchar', nullable: true }) firstName: string | null;
  @Column({ name: 'middle_name', type: 'varchar', nullable: true }) middleName: string | null;
  @Column({ name: 'last_name', type: 'varchar', nullable: true }) lastName: string | null;
  /** Core banking customer number; null = new to bank. */
  @Column({ type: 'varchar', nullable: true }) cif: string | null;
  @Column({ name: 'birth_date', type: 'date' }) birthDate: string;
  @Column() employer: string;
  @Column({ name: 'employment_years', type: 'int' }) employmentYears: number;
  @Column({ name: 'declared_monthly_income_centavos', type: 'bigint', transformer: bigintToNumber }) declaredMonthlyIncomeCentavos: number;
  @Column({ name: 'verified_monthly_income_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) verifiedMonthlyIncomeCentavos: number | null;
  @Column({ name: 'monthly_obligations_centavos', type: 'bigint', transformer: bigintToNumber }) monthlyObligationsCentavos: number;
  @Column({ name: 'existing_default', default: false }) existingDefault: boolean;
  @Column({ name: 'salary_crediting_customer', default: false }) salaryCreditingCustomer: boolean;
  @Column({ name: 'bureau_profile_key' }) bureauProfileKey: string;
  /**
   * Seeded demo request and planned outcome. Not selected by default, so case responses never carry it; only the
   * customer catalog adds it, for branch and loan officers (change restore-demo-shortcuts).
   */
  @Column({ name: 'demo_hint', type: 'jsonb', nullable: true, select: false }) demoHint: { purpose?: string; amountCentavos: number; tenorMonths: number; outcome?: string; reason?: string; expected: string } | null;
}
