import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

/**
 * Role Entity
 * Defines roles for user-business associations
 */
@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  name: string; // 'admin', 'owner', 'accountant', 'viewer'

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'jsonb', default: [] })
  permissions: string[]; // Array of permission strings

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;
}
