import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) code: string;
  @Column() name: string;
  @Column({ name: 'min_amount_centavos', type: 'bigint', transformer: bigintToNumber }) minAmountCentavos: number;
  @Column({ name: 'max_amount_centavos', type: 'bigint', transformer: bigintToNumber }) maxAmountCentavos: number;
  @Column({ name: 'min_tenor_months', type: 'int' }) minTenorMonths: number;
  @Column({ name: 'max_tenor_months', type: 'int' }) maxTenorMonths: number;
  @Column({ name: 'auto_approve_limit_centavos', type: 'bigint', transformer: bigintToNumber }) autoApproveLimitCentavos: number;
  @Column({ name: 'active_rule_set_version' }) activeRuleSetVersion: string;
  @Column() version: string;
}
