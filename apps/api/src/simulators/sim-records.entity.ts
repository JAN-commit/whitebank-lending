import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/**
 * State owned by the SIMULATED external systems, not by the lending app. Kept in separate tables so the
 * fakes behave like real external services (they remember what they already did for a given key).
 */
@Entity('sim_core_loans')
export class SimCoreLoan {
  @PrimaryColumn({ name: 'idempotency_key' }) idempotencyKey: string;
  @Column({ name: 'core_reference', unique: true }) coreReference: string;
  @Column({ type: 'jsonb' }) payload: unknown;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('sim_disbursements')
export class SimDisbursement {
  @PrimaryColumn({ name: 'idempotency_key' }) idempotencyKey: string;
  @Column({ name: 'external_reference', unique: true }) externalReference: string;
  @Column({ type: 'jsonb' }) payload: unknown;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** Restructures and write-offs the simulated core has booked, by idempotency key (collections, F7). */
@Entity('sim_core_servicing')
export class SimCoreServicing {
  @PrimaryColumn({ name: 'idempotency_key' }) idempotencyKey: string;
  @Column() kind: string; // RESTRUCTURE or WRITE_OFF
  @Column({ name: 'loan_no' }) loanNo: string;
  @Column({ name: 'core_reference', unique: true }) coreReference: string;
  @Column({ type: 'jsonb' }) payload: unknown;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
