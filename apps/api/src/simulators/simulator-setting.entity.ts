import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** Every simulated external service with a normal|outage|timeout toggle. The last four serve the restored flows F3 to F7. */
export const SIMULATED_SERVICES = [
  'credit_bureau', 'kyc_aml', 'core_banking', 'disbursement', 'e_signature', 'statement_analysis',
  'ocr', 'appraisal', 'delinquency_feed', 'core_servicing',
] as const;
export type SimulatedService = (typeof SIMULATED_SERVICES)[number];
export type SimulatorMode = 'normal' | 'outage' | 'timeout';

@Entity('simulator_settings')
export class SimulatorSetting {
  @PrimaryColumn() service: SimulatedService;
  @Column({ type: 'varchar', default: 'normal' }) mode: SimulatorMode;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}
