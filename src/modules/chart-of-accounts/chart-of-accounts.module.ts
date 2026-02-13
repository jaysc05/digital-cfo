import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChartOfAccount } from './entities/chart-of-account.entity';
import { ChartOfAccountsService } from './services/chart-of-accounts.service';

/**
 * Chart of Accounts Module
 * Handles chart of accounts management and seeding
 */
@Module({
  imports: [TypeOrmModule.forFeature([ChartOfAccount])],
  providers: [ChartOfAccountsService],
  exports: [ChartOfAccountsService],
})
export class ChartOfAccountsModule {}
