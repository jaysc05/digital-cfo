import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Business } from '../entities/business.entity';

/**
 * ChartOfAccount Entity
 * Represents the chart of accounts - financial categories for recording transactions
 * Pre-seeded with Philippine BIR-compliant account structure
 */
@Entity('chart_of_accounts')
export class ChartOfAccount {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  businessId: string;

  @Column({ type: 'varchar', length: 20 })
  accountCode: string;

  @Column({ type: 'varchar', length: 255 })
  accountName: string;

  @Column({ type: 'varchar', length: 50 })
  accountType: string; // 'asset', 'liability', 'equity', 'revenue', 'expense'

  @Column({ type: 'varchar', length: 100, nullable: true })
  accountSubtype: string | null; // 'current_asset', 'fixed_asset', 'accounts_receivable', etc.

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'uuid', nullable: true })
  parentAccountId: string | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'decimal', precision: 20, scale: 2, default: 0 })
  balance: number;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;

  // Relationships
  @ManyToOne(() => Business, (business) => business.chartOfAccounts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'businessId' })
  business: Business;

  @ManyToOne(() => ChartOfAccount, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parentAccountId' })
  parentAccount: ChartOfAccount;
}
