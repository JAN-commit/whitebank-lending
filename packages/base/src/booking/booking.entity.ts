import { Check, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** One booking per application (unique). The maker and checker must differ (DB check + service check). */
@Entity('bookings')
@Check('"checked_by_id" IS NULL OR "checked_by_id" <> "prepared_by_id"')
export class Booking {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid', unique: true }) applicationId: string;
  /** Sent to core banking and disbursement so retries can never create a second account or payout. */
  @Column({ name: 'booking_key', unique: true }) bookingKey: string;
  @Column({ name: 'prepared_by_id', type: 'uuid' }) preparedById: string;
  @Column({ name: 'checked_by_id', type: 'uuid', nullable: true }) checkedById: string | null;
  @Column({ type: 'varchar' }) status: 'PENDING_CHECK' | 'FAILED' | 'BOOKED' | 'DISBURSED';
  @Column({ type: 'int', default: 0 }) attempts: number;
  @Column({ name: 'last_error', type: 'text', nullable: true }) lastError: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}
