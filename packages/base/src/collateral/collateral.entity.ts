import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

/** F5: the property securing a home loan. One per application; appraisal, lien and insurance are tracked here. */
@Entity('collaterals')
export class Collateral {
  @PrimaryGeneratedColumn('uuid') id: string;
  /** `COL-` and a number from `collateral_ref_seq`. */
  @Column({ unique: true }) ref: string;
  @Column({ name: 'application_id', type: 'uuid', unique: true }) applicationId: string;
  @Column() type: string;
  @Column() description: string;
  @Column({ name: 'title_no' }) titleNo: string;
  @Column({ name: 'owner_name' }) ownerName: string;
  /** Where the loan is paid out (the developer's escrow account, simulated). */
  @Column({ name: 'developer_account', type: 'varchar', nullable: true }) developerAccount: string | null;
  @Column({ name: 'appraised_value_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) appraisedValueCentavos: number | null;
  @Column({ type: 'varchar', nullable: true }) appraiser: string | null;
  @Column({ name: 'appraisal_ref', type: 'varchar', nullable: true }) appraisalRef: string | null;
  @Column({ name: 'appraised_at', type: 'timestamptz', nullable: true }) appraisedAt: Date | null;
  /** LTV at appraisal in tenths of a percent, rounded half up (804 = 80.4%). */
  @Column({ name: 'ltv_permille', type: 'int', nullable: true }) ltvPermille: number | null;
  @Column({ name: 'lien_status', type: 'varchar', default: 'PENDING' }) lienStatus: 'PENDING' | 'REGISTERED';
  @Column({ name: 'lien_ref', type: 'varchar', nullable: true }) lienRef: string | null;
  @Column({ name: 'fire_insurance', type: 'varchar', default: 'PENDING' }) fireInsurance: 'PENDING' | 'ASSIGNED';
  @Column({ name: 'mri_insurance', type: 'varchar', default: 'PENDING' }) mriInsurance: 'PENDING' | 'ASSIGNED';
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
