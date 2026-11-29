import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintToNumber } from '@whitebank/core';
import type { Role } from '@whitebank/shared';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) email: string;
  @Column() name: string;
  @Column({ type: 'varchar' }) role: Role;
  @Column({ name: 'authority_limit_centavos', type: 'bigint', nullable: true, transformer: bigintToNumber })
  authorityLimitCentavos: number | null;
  @Column({ name: 'password_hash', select: false }) passwordHash: string;
}
