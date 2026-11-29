import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

@Entity('repayment_schedule')
@Index(['loanAccountId', 'installmentNo'], { unique: true })
export class ScheduleRowEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'loan_account_id', type: 'uuid' }) loanAccountId: string;
  @Column({ name: 'installment_no', type: 'int' }) installmentNo: number;
  @Column({ name: 'due_date', type: 'date' }) dueDate: string;
  @Column({ name: 'principal_centavos', type: 'bigint', transformer: bigintToNumber }) principalCentavos: number;
  @Column({ name: 'interest_centavos', type: 'bigint', transformer: bigintToNumber }) interestCentavos: number;
  @Column({ name: 'total_centavos', type: 'bigint', transformer: bigintToNumber }) totalCentavos: number;
}
