import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

@Entity('disbursements')
export class Disbursement {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'loan_account_id', type: 'uuid', unique: true }) loanAccountId: string;
  @Column({ name: 'amount_centavos', type: 'bigint', transformer: bigintToNumber }) amountCentavos: number;
  @Column({ name: 'external_reference', unique: true }) externalReference: string;
  @Column() destination: string;
  @Column({ name: 'disbursed_at', type: 'timestamptz' }) disbursedAt: Date;
}
