import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type AmlEscalationStatus = 'OPEN' | 'EXPORTED';

/**
 * PRD F6: a sanctions or watchlist match found at decision time (`KO_SANCTIONS`), escalated to Compliance. At most one
 * per application (unique). Exported once to the simulated AML provider; the export reference is derived from the
 * escalation, so a retry after an outage gets the same reference.
 */
@Entity('aml_escalations')
export class AmlEscalation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid', unique: true }) applicationId: string;
  /** Reason codes and the screening reference only, never the customer's name or contact details. */
  @Column({ name: 'match_summary' }) matchSummary: string;
  @Column({ type: 'varchar', default: 'OPEN' }) status: AmlEscalationStatus;
  @Column({ name: 'opened_at', type: 'timestamptz' }) openedAt: Date;
  @Column({ name: 'reviewed_by_id', type: 'uuid', nullable: true }) reviewedById: string | null;
  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true }) reviewedAt: Date | null;
  @Column({ name: 'review_note', type: 'text', nullable: true }) reviewNote: string | null;
  @Column({ name: 'export_reference', type: 'varchar', nullable: true, unique: true }) exportReference: string | null;
}
