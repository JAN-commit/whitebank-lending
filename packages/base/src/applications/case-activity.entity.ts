import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Who did what and when. Written in the same transaction as the change it describes. */
@Entity('case_activities')
@Index(['applicationId', 'createdAt'])
export class CaseActivity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ name: 'actor_id', type: 'uuid', nullable: true }) actorId: string | null; // null = system
  @Column({ name: 'actor_name' }) actorName: string;
  @Column({ name: 'actor_role' }) actorRole: string;
  @Column() action: string;
  @Column({ name: 'from_status', type: 'varchar', nullable: true }) fromStatus: string | null;
  @Column({ name: 'to_status', type: 'varchar', nullable: true }) toStatus: string | null;
  @Column({ type: 'jsonb', default: {} }) details: Record<string, unknown>;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
