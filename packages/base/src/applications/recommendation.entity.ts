import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

@Entity('recommendations')
export class Recommendation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ name: 'decision_record_id', type: 'uuid' }) decisionRecordId: string;
  @Column({ name: 'officer_id', type: 'uuid' }) officerId: string;
  @Column({ type: 'varchar' }) action: 'APPROVE' | 'DECLINE' | 'COUNTER_OFFER';
  @Column({ name: 'amount_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) amountCentavos: number | null;
  @Column({ name: 'tenor_months', type: 'int', nullable: true }) tenorMonths: number | null;
  @Column({ name: 'is_override' }) isOverride: boolean;
  @Column({ name: 'override_reason_code', type: 'varchar', nullable: true }) overrideReasonCode: string | null;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({ default: true }) active: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
