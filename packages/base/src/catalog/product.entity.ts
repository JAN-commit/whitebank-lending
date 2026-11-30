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
  /** F8, PRD 7.5: LIVE decides automatically; SHADOW and OFF send every case that is not a knockout to a person. */
  @Column({ name: 'automation_mode', type: 'varchar', default: 'LIVE' }) automationMode: 'LIVE' | 'SHADOW' | 'OFF';
  /** F8, PRD 7.5: sends every case that is not a knockout to manual review at once. */
  @Column({ name: 'kill_switch', default: false }) killSwitch: boolean;
  /** F5: secured products go to the credit committee and need collateral. */
  @Column({ default: false }) secured: boolean;
  /** ADR-001 R3 (ADD_ON, monthly rate by grade) or R3a (AMORTIZING, fixed annual rate). */
  @Column({ name: 'pricing_method', type: 'varchar', default: 'ADD_ON' }) pricingMethod: 'ADD_ON' | 'AMORTIZING';
  /** Fixed annual rate of an amortizing product, basis points a year (800 = 8.00%). */
  @Column({ name: 'annual_rate_bp', type: 'int', nullable: true }) annualRateBp: number | null;
  /** Loan-to-value limit of a secured product, whole percent. */
  @Column({ name: 'ltv_limit_pct', type: 'int', nullable: true }) ltvLimitPct: number | null;
}
