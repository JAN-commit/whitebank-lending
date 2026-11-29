import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type DocumentSource = 'GENERATED' | 'BORROWER_UPLOAD';

/**
 * Case document repository (PRD F1: "documents appear in the case repository"; LND-DOC immutable storage).
 * Insert-only: content and its SHA-256 are stored together, so any change would be detectable.
 */
@Entity('case_documents')
export class CaseDocument {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column() kind: string;
  @Column() title: string;
  @Column({ type: 'varchar' }) source: DocumentSource;
  @Column({ type: 'text' }) content: string;
  @Column({ name: 'sha256' }) sha256: string;
  @Column({ name: 'signature_ref', type: 'varchar', nullable: true }) signatureRef: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  /** Insert order; breaks ties between documents written in one transaction (migration CaseDocumentSeq). DB-generated. */
  @Column({ type: 'bigint', insert: false, update: false, select: false }) seq: string;
}
