import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { RuleSetConfig } from '@whitebank/decision';

/**
 * Rule set versions, seeded from packages/decision. A rule set is immutable: a change is a new version, and every
 * decision references the version it used, so old decisions still replay. Applications pin the version at submission.
 */
@Entity('rule_sets')
export class RuleSet {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) version: string;
  @Column({ type: 'jsonb' }) config: RuleSetConfig;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
