import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

export const COMMITTEE_VOTES = ['APPROVE', 'APPROVE_WITH_CONDITIONS', 'DECLINE'] as const;
export type CommitteeVoteValue = (typeof COMMITTEE_VOTES)[number];

/** F5: one credit committee member's vote on a secured case. One vote per approver per case (unique). */
@Entity('committee_votes')
@Unique('UQ_committee_votes_member', ['applicationId', 'approverId'])
export class CommitteeVote {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ name: 'approver_id', type: 'uuid' }) approverId: string;
  @Column({ type: 'varchar' }) vote: CommitteeVoteValue;
  @Column({ type: 'text', nullable: true }) conditions: string | null;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
