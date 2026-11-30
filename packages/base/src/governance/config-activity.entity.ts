import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * F8 configuration change log: who changed which rule set, automation mode or kill switch, and when. Append-only,
 * written in the same transaction as the change.
 */
@Entity('config_activities')
export class ConfigActivity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'actor_id', type: 'uuid', nullable: true }) actorId: string | null;
  @Column({ name: 'actor_name' }) actorName: string;
  @Column({ name: 'actor_role' }) actorRole: string;
  @Column() action: string;
  /** What changed: a rule set version (`PL-RS-3`) or a product code (`PL`). */
  @Column() target: string;
  @Column({ type: 'jsonb', default: {} }) details: Record<string, unknown>;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
