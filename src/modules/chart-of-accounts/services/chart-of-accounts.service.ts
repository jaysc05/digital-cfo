import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChartOfAccount } from '../entities/chart-of-account.entity';

/**
 * Philippine BIR-Compliant Chart of Accounts
 * Standard account codes following Philippine accounting practices
 */
const PHILIPPINE_CHART_OF_ACCOUNTS = [
  // ASSETS (1xxx)
  { code: '1000', name: 'Assets', type: 'asset', subtype: 'total_assets' },
  { code: '1100', name: 'Current Assets', type: 'asset', subtype: 'current_assets' },
  { code: '1110', name: 'Cash', type: 'asset', subtype: 'cash' },
  { code: '1111', name: 'Cash on Hand', type: 'asset', subtype: 'cash' },
  { code: '1112', name: 'Cash in Bank', type: 'asset', subtype: 'cash' },
  { code: '1120', name: 'Accounts Receivable', type: 'asset', subtype: 'accounts_receivable' },
  { code: '1121', name: 'Trade Receivables', type: 'asset', subtype: 'accounts_receivable' },
  { code: '1122', name: 'Other Receivables', type: 'asset', subtype: 'accounts_receivable' },
  { code: '1130', name: 'Allowance for Doubtful Accounts', type: 'asset', subtype: 'contra_asset' },
  { code: '1140', name: 'Inventory', type: 'asset', subtype: 'inventory' },
  { code: '1150', name: 'Prepaid Expenses', type: 'asset', subtype: 'prepaid_expenses' },
  { code: '1160', name: 'Input VAT', type: 'asset', subtype: 'vat_assets' },
  { code: '1170', name: 'Deferred Input VAT', type: 'asset', subtype: 'vat_assets' },
  { code: '1200', name: 'Non-Current Assets', type: 'asset', subtype: 'non_current_assets' },
  { code: '1210', name: 'Property, Plant and Equipment', type: 'asset', subtype: 'fixed_assets' },
  { code: '1211', name: 'Land', type: 'asset', subtype: 'fixed_assets' },
  { code: '1212', name: 'Building', type: 'asset', subtype: 'fixed_assets' },
  { code: '1213', name: 'Office Equipment', type: 'asset', subtype: 'fixed_assets' },
  { code: '1214', name: 'Furniture and Fixtures', type: 'asset', subtype: 'fixed_assets' },
  { code: '1215', name: 'Motor Vehicles', type: 'asset', subtype: 'fixed_assets' },
  { code: '1220', name: 'Accumulated Depreciation', type: 'asset', subtype: 'contra_asset' },
  { code: '1300', name: 'Intangible Assets', type: 'asset', subtype: 'intangible_assets' },
  { code: '1310', name: 'Goodwill', type: 'asset', subtype: 'intangible_assets' },
  { code: '1320', name: 'Software', type: 'asset', subtype: 'intangible_assets' },

  // LIABILITIES (2xxx)
  { code: '2000', name: 'Liabilities', type: 'liability', subtype: 'total_liabilities' },
  { code: '2100', name: 'Current Liabilities', type: 'liability', subtype: 'current_liabilities' },
  { code: '2110', name: 'Accounts Payable', type: 'liability', subtype: 'accounts_payable' },
  { code: '2111', name: 'Trade Payables', type: 'liability', subtype: 'accounts_payable' },
  { code: '2112', name: 'Other Payables', type: 'liability', subtype: 'accounts_payable' },
  { code: '2120', name: 'Notes Payable', type: 'liability', subtype: 'notes_payable' },
  { code: '2130', name: 'Accrued Expenses', type: 'liability', subtype: 'accrued_expenses' },
  { code: '2140', name: 'Output VAT', type: 'liability', subtype: 'vat_liabilities' },
  { code: '2150', name: 'Withholding Tax Payable', type: 'liability', subtype: 'tax_liabilities' },
  { code: '2160', name: 'SSS/PhilHealth/Pag-IBIG Payable', type: 'liability', subtype: 'government_dues' },
  { code: '2200', name: 'Non-Current Liabilities', type: 'liability', subtype: 'non_current_liabilities' },
  { code: '2210', name: 'Long-Term Debt', type: 'liability', subtype: 'long_term_debt' },
  { code: '2220', name: 'Loans Payable', type: 'liability', subtype: 'loans_payable' },

  // EQUITY (3xxx)
  { code: '3000', name: 'Equity', type: 'equity', subtype: 'total_equity' },
  { code: '3100', name: 'Capital', type: 'equity', subtype: 'capital' },
  { code: '3110', name: 'Owner\'s Capital', type: 'equity', subtype: 'capital' },
  { code: '3111', name: 'Capital Stock', type: 'equity', subtype: 'capital' },
  { code: '3120', name: 'Additional Paid-In Capital', type: 'equity', subtype: 'capital' },
  { code: '3200', name: 'Retained Earnings', type: 'equity', subtype: 'retained_earnings' },
  { code: '3210', name: 'Unappropriated Retained Earnings', type: 'equity', subtype: 'retained_earnings' },
  { code: '3220', name: 'Appropriated Retained Earnings', type: 'equity', subtype: 'retained_earnings' },
  { code: '3300', name: 'Current Year Earnings', type: 'equity', subtype: 'current_earnings' },

  // REVENUE (4xxx)
  { code: '4000', name: 'Revenue', type: 'revenue', subtype: 'total_revenue' },
  { code: '4100', name: 'Sales Revenue', type: 'revenue', subtype: 'sales' },
  { code: '4110', name: 'Sales', type: 'revenue', subtype: 'sales' },
  { code: '4120', name: 'Sales Returns and Allowances', type: 'revenue', subtype: 'sales_adjustments' },
  { code: '4130', name: 'Sales Discounts', type: 'revenue', subtype: 'sales_adjustments' },
  { code: '4200', name: 'Service Revenue', type: 'revenue', subtype: 'services' },
  { code: '4210', name: 'Service Income', type: 'revenue', subtype: 'services' },
  { code: '4300', name: 'Other Revenue', type: 'revenue', subtype: 'other_income' },
  { code: '4310', name: 'Interest Income', type: 'revenue', subtype: 'other_income' },
  { code: '4320', name: 'Rental Income', type: 'revenue', subtype: 'other_income' },
  { code: '4330', name: 'Miscellaneous Income', type: 'revenue', subtype: 'other_income' },

  // COST OF GOODS SOLD (5xxx)
  { code: '5000', name: 'Cost of Goods Sold', type: 'expense', subtype: 'cogs' },
  { code: '5100', name: 'Cost of Goods Sold', type: 'expense', subtype: 'cogs' },
  { code: '5110', name: 'Beginning Inventory', type: 'expense', subtype: 'cogs' },
  { code: '5120', name: 'Purchases', type: 'expense', subtype: 'cogs' },
  { code: '5130', name: 'Purchase Returns and Allowances', type: 'expense', subtype: 'cogs' },
  { code: '5140', name: 'Purchase Discounts', type: 'expense', subtype: 'cogs' },
  { code: '5150', name: 'Ending Inventory', type: 'expense', subtype: 'cogs' },

  // EXPENSES (6xxx, 7xxx, 8xxx)
  { code: '6000', name: 'Operating Expenses', type: 'expense', subtype: 'operating_expenses' },
  { code: '6100', name: 'Personnel Expenses', type: 'expense', subtype: 'personnel' },
  { code: '6110', name: 'Salaries and Wages', type: 'expense', subtype: 'personnel' },
  { code: '6120', name: 'Allowances', type: 'expense', subtype: 'personnel' },
  { code: '6130', name: 'Bonuses', type: 'expense', subtype: 'personnel' },
  { code: '6140', name: 'SSS/PhilHealth/Pag-IBIG Contributions', type: 'expense', subtype: 'personnel' },
  { code: '6150', name: 'Terminal Leave Benefits', type: 'expense', subtype: 'personnel' },
  { code: '6200', name: 'Rent Expense', type: 'expense', subtype: 'rent' },
  { code: '6210', name: 'Office Rent', type: 'expense', subtype: 'rent' },
  { code: '6220', name: 'Warehouse Rent', type: 'expense', subtype: 'rent' },
  { code: '6300', name: 'Utilities', type: 'expense', subtype: 'utilities' },
  { code: '6310', name: 'Electricity', type: 'expense', subtype: 'utilities' },
  { code: '6320', name: 'Water', type: 'expense', subtype: 'utilities' },
  { code: '6330', name: 'Telephone and Internet', type: 'expense', subtype: 'utilities' },
  { code: '6400', name: 'Supplies', type: 'expense', subtype: 'supplies' },
  { code: '6410', name: 'Office Supplies', type: 'expense', subtype: 'supplies' },
  { code: '6420', name: 'Fuel and Oil', type: 'expense', subtype: 'supplies' },
  { code: '6500', name: 'Professional Fees', type: 'expense', subtype: 'professional_fees' },
  { code: '6510', name: 'Legal Fees', type: 'expense', subtype: 'professional_fees' },
  { code: '6520', name: 'Audit Fees', type: 'expense', subtype: 'professional_fees' },
  { code: '6530', name: 'Consultancy Fees', type: 'expense', subtype: 'professional_fees' },
  { code: '6600', name: 'Taxes and Licenses', type: 'expense', subtype: 'taxes' },
  { code: '6610', name: 'Business Permits', type: 'expense', subtype: 'taxes' },
  { code: '6620', name: 'Real Property Tax', type: 'expense', subtype: 'taxes' },
  { code: '6630', name: 'Income Tax Expense', type: 'expense', subtype: 'taxes' },
  { code: '6700', name: 'Depreciation', type: 'expense', subtype: 'depreciation' },
  { code: '6710', name: 'Depreciation Expense', type: 'expense', subtype: 'depreciation' },
  { code: '6800', name: 'Insurance', type: 'expense', subtype: 'insurance' },
  { code: '6810', name: 'Property Insurance', type: 'expense', subtype: 'insurance' },
  { code: '6820', name: 'Health Insurance', type: 'expense', subtype: 'insurance' },
  { code: '6900', name: 'Representation and Entertainment', type: 'expense', subtype: 'representation' },
  { code: '7000', name: 'Other Expenses', type: 'expense', subtype: 'other_expenses' },
  { code: '7100', name: 'Bank Charges', type: 'expense', subtype: 'bank_charges' },
  { code: '7200', name: 'Interest Expense', type: 'expense', subtype: 'interest' },
  { code: '7300', name: 'Loss on Sale of Assets', type: 'expense', subtype: 'losses' },
  { code: '7400', name: 'Miscellaneous Expenses', type: 'expense', subtype: 'miscellaneous' },
];

/**
 * Chart of Accounts Service
 * Manages chart of accounts and seeding Philippine-compliant accounts
 */
@Injectable()
export class ChartOfAccountsService {
  private readonly logger = new Logger(ChartOfAccountsService.name);

  constructor(
    @InjectRepository(ChartOfAccount)
    private chartOfAccountRepository: Repository<ChartOfAccount>,
  ) {}

  /**
   * Seed Philippine chart of accounts for a business
   */
  async seedPhilippineChartOfAccounts(businessId: string): Promise<void> {
    // Check if already seeded
    const existingAccounts = await this.chartOfAccountRepository.count({
      where: { businessId },
    });

    if (existingAccounts > 0) {
      this.logger.log(`Chart of accounts already seeded for business ${businessId}`);
      return;
    }

    // Create accounts
    const accounts = PHILIPPINE_CHART_OF_ACCOUNTS.map((accountData) =>
      this.chartOfAccountRepository.create({
        businessId,
        accountCode: accountData.code,
        accountName: accountData.name,
        accountType: accountData.type,
        accountSubtype: accountData.subtype,
        isActive: true,
        balance: 0,
      }),
    );

    await this.chartOfAccountRepository.save(accounts);

    this.logger.log(
      `Seeded ${accounts.length} chart of accounts for business ${businessId}`,
    );
  }

  /**
   * Get all chart of accounts for a business
   */
  async findByBusinessId(businessId: string): Promise<ChartOfAccount[]> {
    return this.chartOfAccountRepository.find({
      where: { businessId, isActive: true },
      order: { accountCode: 'ASC' },
    });
  }

  /**
   * Get accounts by type
   */
  async findByType(
    businessId: string,
    accountType: string,
  ): Promise<ChartOfAccount[]> {
    return this.chartOfAccountRepository.find({
      where: { businessId, accountType, isActive: true },
      order: { accountCode: 'ASC' },
    });
  }

  /**
   * Get account by ID
   */
  async findById(id: string): Promise<ChartOfAccount | null> {
    return this.chartOfAccountRepository.findOne({
      where: { id },
    });
  }
}
