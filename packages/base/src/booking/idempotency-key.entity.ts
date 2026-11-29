import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/** Stores the response for a completed request so a repeat with the same key replays it. */
@Entity('idempotency_keys')
export class IdempotencyKey {
  @PrimaryColumn() key: string;
  @Column() scope: string;
  @Column({ name: 'request_hash' }) requestHash: string;
  @Column({ name: 'response_status', type: 'int' }) responseStatus: number;
  @Column({ type: 'jsonb' }) response: unknown;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
