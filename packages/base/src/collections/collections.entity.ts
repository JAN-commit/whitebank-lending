import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';

/**
 * Collections (PRD F7, LND-CLX-*). Serviced loans live in core; these tables hold what the lending platform adds:
 * the collection case per delinquent loan, contacts, promises to pay, restructures, write-offs and recoveries.
 * Money is integer centavos in bigint columns.
 */

export const ACCOUNT_STATUSES = ['DELINQUENT', 'RESTRUCTURED', 'WRITTEN_OFF'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** One collection case: a delinquent loan placed by the core delinquency feed. */
@Entity('collection_accounts')
export class CollectionAccount {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'loan_no', unique: true }) loanNo: string;
  @Column({ name: 'borrower_name' }) borrowerName: string;
  @Column({ name: 'product_code' }) productCode: string;
  @Column({ name: 'principal_centavos', type: 'bigint', transformer: bigintToNumber }) principalCentavos: number;
  @Column({ name: 'outstanding_centavos', type: 'bigint', transformer: bigintToNumber }) outstandingCentavos: number;
  @Column({ name: 'overdue_centavos', type: 'bigint', transformer: bigintToNumber }) overdueCentavos: number;
  @Column({ name: 'days_past_due', type: 'int' }) daysPastDue: number;
  @Column() bucket: string;
  @Column({ name: 'phone_masked' }) phoneMasked: string;
  @Column() strategy: string;
  @Column({ name: 'next_action' }) nextAction: string;
  @Column({ type: 'varchar', default: 'DELINQUENT' }) status: AccountStatus;
  @Column({ name: 'feed_ref' }) feedRef: string;
  @Column({ name: 'feed_as_of', type: 'date' }) feedAsOf: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

/** Who did what and when on a collection case. Written in the same transaction as the change it describes. */
@Entity('collection_activities')
@Index('IDX_collection_activities_account_created', ['accountId', 'createdAt'])
export class CollectionActivity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'account_id', type: 'uuid' }) accountId: string;
  @Column({ name: 'actor_id', type: 'uuid', nullable: true }) actorId: string | null; // null = system
  @Column({ name: 'actor_name' }) actorName: string;
  @Column({ name: 'actor_role' }) actorRole: string;
  @Column() action: string;
  @Column({ type: 'jsonb', default: {} }) details: Record<string, unknown>;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

export const CALL_OUTCOMES = ['SPOKE_TO_BORROWER', 'NO_ANSWER', 'WRONG_NUMBER', 'REFUSED_TO_PAY'] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

/** Contact history: calls logged by collectors, plus reminders and contacts carried in from the feed. */
@Entity('collection_contacts')
@Index('IDX_collection_contacts_account_date', ['accountId', 'contactDate'])
export class CollectionContact {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'account_id', type: 'uuid' }) accountId: string;
  @Column() channel: string; // CALL, SMS, EMAIL, FIELD_VISIT
  @Column({ type: 'varchar', nullable: true }) outcome: string | null;
  @Column() summary: string;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({ name: 'by_name' }) byName: string;
  @Column({ name: 'by_user_id', type: 'uuid', nullable: true }) byUserId: string | null;
  @Column({ type: 'boolean', default: false }) automated: boolean;
  /** Real time of the contact (audit). */
  @Column({ name: 'contacted_at', type: 'timestamptz' }) contactedAt: Date;
  /** Demo only: the simulated time the contact rules were checked against, when the demo clock was set. */
  @Column({ name: 'simulated_at', type: 'timestamptz', nullable: true }) simulatedAt: Date | null;
  /** Manila calendar date of the contact, for the per-day contact limit. */
  @Column({ name: 'contact_date', type: 'date' }) contactDate: string;
}

export type PromiseStatus = 'OPEN' | 'REPLACED';

/** Promise to pay. An OPEN promise whose date has passed is shown as broken. */
@Entity('collection_promises')
export class CollectionPromise {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'account_id', type: 'uuid' }) accountId: string;
  @Column({ name: 'amount_centavos', type: 'bigint', transformer: bigintToNumber }) amountCentavos: number;
  @Column({ name: 'promised_date', type: 'date' }) promisedDate: string;
  @Column({ type: 'varchar', default: 'OPEN' }) status: PromiseStatus;
  @Column({ name: 'by_name' }) byName: string;
  @Column({ name: 'by_user_id', type: 'uuid', nullable: true }) byUserId: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

export type RestructureStatus = 'REQUESTED' | 'PROPOSED' | 'BOOKED' | 'REJECTED';

/** Borrower request, collector proposal, approver decision and core booking for one restructure. */
@Entity('restructures')
export class Restructure {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'account_id', type: 'uuid' }) accountId: string;
  @Column({ type: 'varchar' }) status: RestructureStatus;
  @Column({ name: 'request_reason', type: 'text' }) requestReason: string;
  @Column({ name: 'request_channel' }) requestChannel: string;
  @Column({ name: 'requested_at', type: 'timestamptz' }) requestedAt: Date;
  @Column({ name: 'new_tenor_months', type: 'int', nullable: true }) newTenorMonths: number | null;
  @Column({ name: 'holiday_months', type: 'int', nullable: true }) holidayMonths: number | null;
  @Column({ name: 'outstanding_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) outstandingCentavos: number | null;
  @Column({ name: 'est_installment_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) estInstallmentCentavos: number | null;
  @Column({ name: 'proposal_note', type: 'text', nullable: true }) proposalNote: string | null;
  @Column({ name: 'proposed_by_id', type: 'uuid', nullable: true }) proposedById: string | null;
  @Column({ name: 'proposed_by_name', type: 'varchar', nullable: true }) proposedByName: string | null;
  @Column({ name: 'proposed_at', type: 'timestamptz', nullable: true }) proposedAt: Date | null;
  @Column({ name: 'decided_by_id', type: 'uuid', nullable: true }) decidedById: string | null;
  @Column({ name: 'decided_by_name', type: 'varchar', nullable: true }) decidedByName: string | null;
  @Column({ name: 'approver_limit_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) approverLimitCentavos: number | null;
  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true }) decidedAt: Date | null;
  @Column({ name: 'decision_note', type: 'text', nullable: true }) decisionNote: string | null;
  @Column({ name: 'booking_key', type: 'varchar', nullable: true, unique: true }) bookingKey: string | null;
  @Column({ name: 'core_reference', type: 'varchar', nullable: true, unique: true }) coreReference: string | null;
  @Column({ name: 'new_installment_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) newInstallmentCentavos: number | null;
  @Column({ name: 'first_due_date', type: 'date', nullable: true }) firstDueDate: string | null;
  @Column({ name: 'booked_at', type: 'timestamptz', nullable: true }) bookedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

export type WriteOffStatus = 'RECOMMENDED' | 'WRITTEN_OFF' | 'REJECTED';

/** Write-off recommendation (collections), approval by authority level (approver) and core booking. */
@Entity('write_offs')
export class WriteOff {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'account_id', type: 'uuid' }) accountId: string;
  @Column({ type: 'varchar' }) status: WriteOffStatus;
  @Column({ name: 'amount_centavos', type: 'bigint', transformer: bigintToNumber }) amountCentavos: number;
  @Column({ name: 'days_past_due', type: 'int' }) daysPastDue: number;
  @Column({ type: 'text' }) justification: string;
  @Column({ name: 'recommended_by_id', type: 'uuid' }) recommendedById: string;
  @Column({ name: 'recommended_by_name' }) recommendedByName: string;
  @Column({ name: 'recommended_at', type: 'timestamptz' }) recommendedAt: Date;
  @Column({ name: 'decided_by_id', type: 'uuid', nullable: true }) decidedById: string | null;
  @Column({ name: 'decided_by_name', type: 'varchar', nullable: true }) decidedByName: string | null;
  @Column({ name: 'approver_limit_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber }) approverLimitCentavos: number | null;
  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true }) decidedAt: Date | null;
  @Column({ name: 'decision_note', type: 'text', nullable: true }) decisionNote: string | null;
  @Column({ name: 'booking_key', type: 'varchar', nullable: true, unique: true }) bookingKey: string | null;
  @Column({ name: 'core_reference', type: 'varchar', nullable: true, unique: true }) coreReference: string | null;
  @Column({ name: 'written_off_at', type: 'timestamptz', nullable: true }) writtenOffAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** Money received on an account after it was written off. */
@Entity('recoveries')
export class Recovery {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'write_off_id', type: 'uuid' }) writeOffId: string;
  @Column({ name: 'account_id', type: 'uuid' }) accountId: string;
  @Column({ name: 'amount_centavos', type: 'bigint', transformer: bigintToNumber }) amountCentavos: number;
  /** Client request key: a retry replays instead of recording the payment twice. Null on rows from before the key existed. */
  @Column({ name: 'idempotency_key', type: 'varchar', nullable: true, unique: true }) idempotencyKey: string | null;
  @Column({ name: 'received_on', type: 'date' }) receivedOn: string;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({ name: 'recorded_by_id', type: 'uuid' }) recordedById: string;
  @Column({ name: 'recorded_by_name' }) recordedByName: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/**
 * F7 collections demo clock (design D14): a simulated time for the collections rules only (contact hours, Sundays,
 * promise dates, days past due). One row (id 1); null = real time. Kept in the database so every API instance and a
 * restart see the same clock. Each set and clear is also logged as a collections activity.
 */
@Entity('collections_demo_clock')
export class CollectionsDemoClock {
  @PrimaryColumn({ type: 'smallint' }) id: number;
  @Column({ name: 'simulated_at', type: 'timestamptz', nullable: true }) simulatedAt: Date | null;
  @Column({ name: 'set_by_id', type: 'uuid', nullable: true }) setById: string | null;
  @Column({ name: 'set_by_name', type: 'varchar', nullable: true }) setByName: string | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

/** Each import of the daily delinquency feed. */
@Entity('collection_feed_runs')
export class CollectionFeedRun {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'feed_ref' }) feedRef: string;
  @Column({ name: 'as_of_date', type: 'date' }) asOfDate: string;
  @Column({ name: 'accounts_in_feed', type: 'int' }) accountsInFeed: number;
  @Column({ name: 'new_accounts', type: 'int' }) newAccounts: number;
  @Column({ name: 'run_by_id', type: 'uuid', nullable: true }) runById: string | null;
  @Column({ name: 'run_by_name' }) runByName: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

export const COLLECTION_ENTITIES = [CollectionAccount, CollectionActivity, CollectionContact, CollectionPromise, Restructure, WriteOff, Recovery, CollectionFeedRun, CollectionsDemoClock];
