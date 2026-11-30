import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type IntakeKind = 'SPREADSHEET' | 'EMAIL';

/** F4: one partner spreadsheet or email bundle sent to intake (simulated upload: name and declared size only). */
@Entity('intake_batches')
export class IntakeBatch {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar' }) kind: IntakeKind;
  @Column({ name: 'file_name' }) fileName: string;
  @Column({ name: 'size_bytes', type: 'int' }) sizeBytes: number;
  @Column() provider: string;
  @Column({ name: 'uploaded_by_id', type: 'uuid' }) uploadedById: string;
  @Column({ name: 'rows_read', type: 'int' }) rowsRead: number;
  @Column({ name: 'drafts_created', type: 'int' }) draftsCreated: number;
  @Column({ name: 'row_errors', type: 'int' }) rowErrors: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

export type IntakeRowStatus = 'CREATED' | 'ERROR';

/** F4: one row of a batch: the draft it created, or the row error. A row error never blocks the other rows. */
@Entity('intake_rows')
@Index('IDX_intake_rows_batch', ['batchId', 'rowNo'])
export class IntakeRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'batch_id', type: 'uuid' }) batchId: string;
  /** Spreadsheet row number; 1 for an email bundle. */
  @Column({ name: 'row_no', type: 'int' }) rowNo: number;
  @Column({ name: 'applicant_ref', type: 'varchar', nullable: true }) applicantRef: string | null;
  @Column({ type: 'varchar' }) status: IntakeRowStatus;
  @Column({ name: 'application_id', type: 'uuid', nullable: true }) applicationId: string | null;
  @Column({ type: 'jsonb', default: [] }) flags: string[];
  @Column({ type: 'text', nullable: true }) error: string | null;
}
