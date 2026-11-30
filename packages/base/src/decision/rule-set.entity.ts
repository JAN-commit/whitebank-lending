import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { RuleSetConfig } from '@whitebank/decision';

export const RULE_SET_STATUSES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'REJECTED'] as const;
export type RuleSetStatus = (typeof RULE_SET_STATUSES)[number];

/**
 * Rule set versions. Seeded versions from packages/decision are PUBLISHED. A published rule set is immutable: a change
 * is a new version that goes DRAFT -> IN_REVIEW -> PUBLISHED (approved by someone other than the author) or REJECTED
 * (F8). Every decision references the version it used, so old decisions still replay. Applications pin the version at
 * submission.
 */
@Entity('rule_sets')
export class RuleSet {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) version: string;
  @Column({ type: 'jsonb' }) config: RuleSetConfig;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column({ type: 'varchar', default: 'PUBLISHED' }) status: RuleSetStatus;
  /** The published version the draft started from; publish is refused if it is no longer the active one. */
  @Column({ name: 'base_version', type: 'varchar', nullable: true }) baseVersion: string | null;
  @Column({ name: 'change_note', type: 'text', nullable: true }) changeNote: string | null;
  /** Null for the seeded versions. */
  @Column({ name: 'created_by_id', type: 'uuid', nullable: true }) createdById: string | null;
  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true }) submittedAt: Date | null;
  @Column({ name: 'reviewed_by_id', type: 'uuid', nullable: true }) reviewedById: string | null;
  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true }) reviewedAt: Date | null;
  @Column({ name: 'review_note', type: 'text', nullable: true }) reviewNote: string | null;
  @Column({ name: 'published_at', type: 'timestamptz', nullable: true }) publishedAt: Date | null;
}
