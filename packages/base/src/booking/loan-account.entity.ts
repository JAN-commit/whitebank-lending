import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

@Entity('loan_accounts')
export class LoanAccount {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid', unique: true }) applicationId: string;
  @Column({ name: 'core_reference', unique: true }) coreReference: string;
  @Column({ name: 'principal_centavos', type: 'bigint', transformer: bigintToNumber }) principalCentavos: number;
  @Column({ name: 'total_interest_centavos', type: 'bigint', transformer: bigintToNumber }) totalInterestCentavos: number;
  /** Add-on monthly rate in basis points (ADR-001 R3). */
  @Column({ name: 'rate_bp_monthly', type: 'int' }) rateBpMonthly: number;
  @Column({ name: 'tenor_months', type: 'int' }) tenorMonths: number;
  @Column({ name: 'booking_date', type: 'date' }) bookingDate: string;
  @Column({ name: 'booked_at', type: 'timestamptz' }) bookedAt: Date;
}
