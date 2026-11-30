import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { DecisionInputs, DecisionResult, Outcome, Routing } from '@whitebank/decision';

/** Append-only. Stores the exact inputs and rule set version so the decision can be replayed. */
@Entity('decision_records')
@Index(['applicationId', 'sequence'], { unique: true })
export class DecisionRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ type: 'int' }) sequence: number;
  @Column({ name: 'rule_set_version' }) ruleSetVersion: string;
  @Column({ name: 'engine_version' }) engineVersion: string;
  @Column({ type: 'varchar' }) outcome: Outcome;
  @Column({ type: 'int', nullable: true }) score: number | null;
  @Column({ type: 'varchar', nullable: true }) grade: string | null;
  @Column({ type: 'jsonb' }) inputs: DecisionInputs;
  @Column({ type: 'jsonb' }) result: DecisionResult;
  /** F8: where automation sent the case (mode, kill switch, routed status). Null on records from before routing (= LIVE). */
  @Column({ type: 'jsonb', nullable: true }) routing: Routing | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
