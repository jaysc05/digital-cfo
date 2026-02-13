import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { BusinessUser } from './business-user.entity';
import { ChartOfAccount } from '../chart-of-accounts/entities/chart-of-account.entity';

/**
 * Business Entity
 * Represents a business/company in the multi-tenant system
 */
@Entity('businesses')
export class Business {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  businessName: string;

  @Column({
    type: 'varchar',
    length: 100,
    default: 'sole_proprietorship',
  })
  businessType: string; // 'sole_proprietorship', 'corporation', 'partnership'

  @Column({ type: 'varchar', length: 13, nullable: true })
  taxIdentificationNumber: string | null;

  @Column({ type: 'jsonb', default: {} })
  businessAddress: {
    street?: string;
    city?: string;
    province?: string;
    postalCode?: string;
    country?: string;
  };

  @Column({ type: 'jsonb', nullable: true })
  contactInformation: {
    email?: string;
    phone?: string;
    mobile?: string;
  } | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  industryCode: string | null; // PSIC code

  @Column({ type: 'date', default: () => "'2024-01-01'" })
  fiscalYearStart: Date;

  @Column({ type: 'varchar', length: 3, default: 'PHP' })
  baseCurrency: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'varchar', length: 50, default: 'free' })
  subscriptionPlan: string;

  @Column({ type: 'jsonb', default: {} })
  settings: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;

  // Relationships
  @OneToMany(() => BusinessUser, (businessUser) => businessUser.business)
  businessUsers: BusinessUser[];

  @OneToMany(() => ChartOfAccount, (chartOfAccount) => chartOfAccount.business)
  chartOfAccounts: ChartOfAccount[];
}
