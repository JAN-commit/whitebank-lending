import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

@Entity('approvals')
export class Approval {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ name: 'recommendation_id', type: 'uuid' }) recommendationId: string;
  @Column({ name: 'approver_id', type: 'uuid' }) approverId: string;
  @Column({ type: 'varchar' }) action: 'APPROVE' | 'DECLINE' | 'RETURN';
  @Column({ name: 'amount_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) amountCentavos: number | null;
  /** The approver's limit at the time of the check, kept for audit. */
  @Column({ name: 'limit_at_time_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) limitAtTimeCentavos: number | null;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
