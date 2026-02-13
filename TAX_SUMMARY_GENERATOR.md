# Tax Summary Generator - Philippine BIR Compliance

## Module Overview

The Tax Summary Generator module automates the calculation and reporting of Philippine taxes based on Bureau of Internal Revenue (BIR) requirements. It processes financial data to generate tax summaries for VAT, Percentage Tax, and Income Tax compliance, ensuring accuracy and audit trail for Filipino MSMEs.

## Philippine Tax Framework

### 1. Value Added Tax (VAT)
- **Standard Rate**: 12%
- **Threshold**: Annual sales > ₱3,000,000
- **Filing**: Monthly (Form 2550M) and Quarterly (Form 2550Q)
- **Due Dates**: 
  - Monthly: 20th day of following month
  - Quarterly: 25th day of month following quarter end

### 2. Percentage Tax
- **Rates**: Vary by industry (2-8%)
- **Threshold**: Annual sales ≤ ₱3,000,000
- **Common Rates**:
  - Gross receipts from sale of goods: 3%
  - Services: 3%
  - Transport services: 2-3%
  - Lease of property: 3%

### 3. Income Tax
- **Corporate Income Tax**: 25% (as of R.A. 10963)
- **Minimum Corporate Income Tax (MCIT)**: 2% of gross income
- **Individual/Sole Proprietorship**:
  - Graduated rates: 20-35%
  - 8% preferential rate (optional)

## Tax Calculation Logic

### 1. VAT Calculation Algorithm

```python
def calculate_vat_summary(business_id, period_start, period_end):
    """
    Calculate VAT summary per BIR Form 2550M/2550Q requirements
    """
    
    # Step 1: Gather all taxable transactions
    transactions = get_vat_transactions(business_id, period_start, period_end)
    
    # Step 2: Separate output and input VAT
    output_vat_transactions = filter_output_vat(transactions)
    input_vat_transactions = filter_input_vat(transactions)
    
    # Step 3: Calculate Output VAT (Sales)
    output_vat_details = calculate_output_vat(output_vat_transactions)
    
    # Step 4: Calculate Input VAT (Purchases)
    input_vat_details = calculate_input_vat(input_vat_transactions)
    
    # Step 5: Apply special rules
    zero_rated_sales = calculate_zero_rated_sales(output_vat_transactions)
    exempt_sales = calculate_exempt_sales(output_vat_transactions)
    
    # Step 6: Compute net VAT
    net_vat_payable = output_vat_details['total_vat'] - input_vat_details['total_input_vat']
    
    # Step 7: Apply withholding tax credits
    withholding_tax_credits = calculate_withholding_tax_credits(transactions)
    
    # Step 8: Final computation
    final_vat_payable = net_vat_payable - withholding_tax_credits
    
    return {
        'vat_type': 'standard_vat',
        'period': {
            'start': period_start,
            'end': period_end
        },
        'output_vat': output_vat_details,
        'input_vat': input_vat_details,
        'special_transactions': {
            'zero_rated_sales': zero_rated_sales,
            'exempt_sales': exempt_sales
        },
        'computation': {
            'gross_output_vat': output_vat_details['total_vat'],
            'total_input_vat': input_vat_details['total_input_vat'],
            'net_vat_before_credits': net_vat_payable,
            'withholding_tax_credits': withholding_tax_credits,
            'vat_payable': final_vat_payable
        }
    }

def calculate_output_vat(transactions):
    """
    Calculate output VAT from sales transactions
    """
    sales_categories = {}
    total_gross_sales = 0
    total_vat = 0
    
    for transaction in transactions:
        category = transaction['category']
        gross_amount = transaction['amount']
        vat_amount = transaction.get('vat_amount', 0)
        
        # Categorize sales
        if category not in sales_categories:
            sales_categories[category] = {
                'gross_sales': 0,
                'vat_amount': 0,
                'count': 0
            }
        
        sales_categories[category]['gross_sales'] += gross_amount
        sales_categories[category]['vat_amount'] += vat_amount
        sales_categories[category]['count'] += 1
        
        total_gross_sales += gross_amount
        total_vat += vat_amount
    
    return {
        'sales_categories': sales_categories,
        'total_gross_sales': total_gross_sales,
        'total_vat': total_vat,
        'transaction_count': len(transactions)
    }

def calculate_input_vat(transactions):
    """
    Calculate input VAT from purchase transactions
    """
    expense_categories = {}
    total_gross_purchases = 0
    total_input_vat = 0
    
    for transaction in transactions:
        category = transaction['category']
        gross_amount = transaction['amount']
        input_vat = transaction.get('input_vat', 0)
        
        # Only include VAT-eligible purchases
        if is_vat_eligible_purchase(transaction):
            if category not in expense_categories:
                expense_categories[category] = {
                    'gross_purchases': 0,
                    'input_vat': 0,
                    'count': 0
                }
            
            expense_categories[category]['gross_purchases'] += gross_amount
            expense_categories[category]['input_vat'] += input_vat
            expense_categories[category]['count'] += 1
            
            total_gross_purchases += gross_amount
            total_input_vat += input_vat
    
    return {
        'purchase_categories': expense_categories,
        'total_gross_purchases': total_gross_purchases,
        'total_input_vat': total_input_vat,
        'transaction_count': len(transactions)
    }

def is_vat_eligible_purchase(purchase):
    """
    Check if purchase is eligible for input VAT credit
    """
    # Exclude non-VAT eligible items
    excluded_categories = [
        'salaries_wages',
        'interest_expenses',
        'losses',
        'personal_expenses'
    ]
    
    return purchase['category'] not in excluded_categories
```

### 2. Percentage Tax Calculation

```python
def calculate_percentage_tax_summary(business_id, period_start, period_end):
    """
    Calculate Percentage Tax for non-VAT registered businesses
    """
    
    # Step 1: Determine business classification and applicable rate
    business_info = get_business_registration_info(business_id)
    applicable_rate = get_percentage_tax_rate(business_info['industry_code'])
    
    # Step 2: Gather gross receipts
    gross_receipts = get_gross_receipts(business_id, period_start, period_end)
    
    # Step 3: Categorize receipts by tax rate
    categorized_receipts = categorize_by_tax_rate(gross_receipts, applicable_rate)
    
    # Step 4: Calculate tax per category
    tax_calculations = {}
    total_percentage_tax = 0
    
    for category, rate in applicable_rate.items():
        receipts = categorized_receipts.get(category, [])
        gross_amount = sum(r['amount'] for r in receipts)
        tax_amount = gross_amount * rate
        
        tax_calculations[category] = {
            'rate': rate,
            'gross_amount': gross_amount,
            'tax_amount': tax_amount,
            'transaction_count': len(receipts)
        }
        
        total_percentage_tax += tax_amount
    
    return {
        'tax_type': 'percentage_tax',
        'period': {
            'start': period_start,
            'end': period_end
        },
        'applicable_rates': applicable_rate,
        'tax_computation': tax_calculations,
        'summary': {
            'total_gross_receipts': sum(r['amount'] for r in gross_receipts),
            'total_percentage_tax': total_percentage_tax,
            'effective_rate': total_percentage_tax / sum(r['amount'] for r in gross_receipts) if gross_receipts else 0
        }
    }

def get_percentage_tax_rate(industry_code):
    """
    Get applicable percentage tax rate based on industry
    """
    rate_mapping = {
        'retail_trade': 0.03,          # 3%
        'services_general': 0.03,      # 3%
        'transport_land': 0.02,        # 2%
        'transport_air_sea': 0.03,    # 3%
        'lease_residential': 0.03,     # 3%
        'lease_commercial': 0.03,      # 3%
        'professional_services': 0.03,  # 3%
        'amusements': 0.03,            # 3%
        'communications': 0.03,        # 3%
        'electricity': 0.02,            # 2%
        'water': 0.02,                 # 2%
        'hotels_restaurants': 0.03,     # 3%
    }
    
    return rate_mapping.get(industry_code, 0.03)  # Default to 3%
```

### 3. Income Tax Calculation

```python
def calculate_income_tax_summary(business_id, year_start, year_end):
    """
    Calculate Income Tax for the year
    """
    
    # Step 1: Determine tax residency and structure
    business_info = get_business_registration_info(business_id)
    tax_structure = business_info['tax_structure']  # 'corporate', 'sole_proprietorship', 'partnership'
    
    # Step 2: Calculate gross income
    gross_income = calculate_gross_income(business_id, year_start, year_end)
    
    # Step 3: Calculate allowable deductions
    deductions = calculate_allowable_deductions(business_id, year_start, year_end)
    
    # Step 4: Compute taxable income
    taxable_income = gross_income['total'] - deductions['total_deductions']
    
    # Step 5: Apply appropriate tax formula
    if tax_structure == 'corporate':
        tax_computation = calculate_corporate_income_tax(taxable_income)
    elif tax_structure == 'sole_proprietorship':
        tax_computation = calculate_individual_income_tax(taxable_income)
    else:
        tax_computation = calculate_partnership_tax(taxable_income)
    
    # Step 6: Check for minimum tax
    if tax_structure == 'corporate':
        mcit = gross_income['total'] * 0.02  # 2% MCIT
        final_tax = max(tax_computation['tax_due'], mcit)
        
        if mcit > tax_computation['tax_due']:
            tax_computation['applied_mcit'] = True
            tax_computation['mcit_amount'] = mcit
    else:
        final_tax = tax_computation['tax_due']
    
    return {
        'tax_type': 'income_tax',
        'tax_structure': tax_structure,
        'period': {
            'start': year_start,
            'end': year_end
        },
        'income_computation': gross_income,
        'deduction_computation': deductions,
        'taxable_income': taxable_income,
        'tax_computation': tax_computation,
        'final_tax': final_tax,
        'quarterly_installments': calculate_required_installments(final_tax, business_id)
    }

def calculate_gross_income(business_id, year_start, year_end):
    """
    Calculate gross income from all sources
    """
    income_sources = {}
    
    # Sales/Service Income
    sales_income = get_sales_income(business_id, year_start, year_end)
    income_sources['sales_income'] = sales_income
    
    # Interest Income
    interest_income = get_interest_income(business_id, year_start, year_end)
    income_sources['interest_income'] = interest_income
    
    # Rental Income
    rental_income = get_rental_income(business_id, year_start, year_end)
    income_sources['rental_income'] = rental_income
    
    # Other Income
    other_income = get_other_income(business_id, year_start, year_end)
    income_sources['other_income'] = other_income
    
    total_income = sum(source['amount'] for source in income_sources.values())
    
    return {
        'by_source': income_sources,
        'total': total_income
    }

def calculate_allowable_deductions(business_id, year_start, year_end):
    """
    Calculate allowable business deductions
    """
    deduction_categories = {}
    
    # Operating Expenses
    operating_expenses = get_operating_expenses(business_id, year_start, year_end)
    deduction_categories['operating_expenses'] = operating_expenses
    
    # Cost of Goods Sold
    cost_of_goods = get_cost_of_goods_sold(business_id, year_start, year_end)
    deduction_categories['cost_of_goods_sold'] = cost_of_goods
    
    # Depreciation
    depreciation = calculate_depreciation(business_id, year_start, year_end)
    deduction_categories['depreciation'] = depreciation
    
    # Interest Expense
    interest_expense = get_interest_expense(business_id, year_start, year_end)
    deduction_categories['interest_expense'] = interest_expense
    
    # Bad Debts
    bad_debts = calculate_allowable_bad_debts(business_id, year_start, year_end)
    deduction_categories['bad_debts'] = bad_debts
    
    # Taxes (excluding income tax)
    business_taxes = get_business_taxes(business_id, year_start, year_end)
    deduction_categories['business_taxes'] = business_taxes
    
    total_deductions = sum(category['amount'] for category in deduction_categories.values())
    
    return {
        'by_category': deduction_categories,
        'total_deductions': total_deductions
    }

def calculate_corporate_income_tax(taxable_income):
    """
    Calculate corporate income tax at 25% rate
    """
    tax_rate = 0.25  # 25% corporate tax rate
    tax_due = taxable_income * tax_rate
    
    return {
        'tax_rate': tax_rate,
        'taxable_income': taxable_income,
        'tax_due': tax_due,
        'tax_formula': f'{taxable_income} × {tax_rate} = {tax_due}'
    }

def calculate_individual_income_tax(taxable_income):
    """
    Calculate graduated individual income tax
    """
    # 2024 Tax Table (post-TRAIN Law)
    tax_brackets = [
        {'min': 0, 'max': 250000, 'base_tax': 0, 'rate': 0.00},
        {'min': 250001, 'max': 400000, 'base_tax': 0, 'rate': 0.20},
        {'min': 400001, 'max': 800000, 'base_tax': 30000, 'rate': 0.25},
        {'min': 800001, 'max': 2000000, 'base_tax': 130000, 'rate': 0.30},
        {'min': 2000001, 'max': 8000000, 'base_tax': 490000, 'rate': 0.32},
        {'min': 8000001, 'max': float('inf'), 'base_tax': 2410000, 'rate': 0.35}
    ]
    
    # Find applicable bracket
    for bracket in tax_brackets:
        if taxable_income >= bracket['min'] and taxable_income <= bracket['max']:
            excess_over_min = taxable_income - bracket['min']
            tax_due = bracket['base_tax'] + (excess_over_min * bracket['rate'])
            
            return {
                'tax_bracket': f"₱{bracket['min']:,} - ₱{bracket['max']:,}",
                'base_tax': bracket['base_tax'],
                'excess_income': excess_over_min,
                'tax_rate': bracket['rate'],
                'tax_on_excess': excess_over_min * bracket['rate'],
                'taxable_income': taxable_income,
                'tax_due': tax_due,
                'tax_formula': f'{bracket["base_tax"]} + ({excess_over_min} × {bracket["rate"]}) = {tax_due}'
            }
    
    return {'error': 'Taxable income exceeds maximum bracket'}
```

## Required Financial Inputs

### Database Query Requirements

```sql
-- Get VAT-eligible transactions for the period
SELECT 
    t.id,
    t.transaction_date,
    t.description,
    t.amount,
    te.vat_type,
    te.vat_amount,
    te.input_vat,
    ca.account_subtype as category,
    t.customer_name,
    t.supplier_name
FROM transactions t
JOIN transaction_entries te ON t.id = te.transaction_id
JOIN chart_of_accounts ca ON te.account_id = ca.id
WHERE t.business_id = $1
    AND t.transaction_date BETWEEN $2 AND $3
    AND t.status = 'posted'
    AND (te.vat_type IN ('vat', 'zero-rated', 'vat-exempt') OR te.input_vat > 0);

-- Get gross receipts for percentage tax
SELECT 
    t.transaction_date,
    t.description,
    t.amount,
    ca.account_subtype as category,
    ir.vat_type
FROM transactions t
JOIN transaction_entries te ON t.id = te.transaction_id
JOIN chart_of_accounts ca ON te.account_id = ca.id
LEFT JOIN income_records ir ON t.id = ir.transaction_id
WHERE t.business_id = $1
    AND t.transaction_date BETWEEN $2 AND $3
    AND t.transaction_type = 'income'
    AND t.status = 'posted';

-- Get expense details for income tax deductions
SELECT 
    t.transaction_date,
    t.description,
    t.amount,
    ca.account_subtype as category,
    er.expense_type,
    er.input_vat,
    CASE 
        WHEN ca.account_subtype IN ('salaries_wages', 'commission') THEN 'non_deductible'
        WHEN ca.account_subtype IN ('losses', 'personal_expenses') THEN 'non_deductible'
        ELSE 'deductible'
    END as deduction_status
FROM transactions t
JOIN transaction_entries te ON t.id = te.transaction_id
JOIN chart_of_accounts ca ON te.account_id = ca.id
LEFT JOIN expense_records er ON t.id = er.transaction_id
WHERE t.business_id = $1
    AND t.transaction_date BETWEEN $2 AND $3
    AND t.transaction_type = 'expense'
    AND t.status = 'posted';
```

### Input Validation Rules

```typescript
export interface TaxPeriodInput {
  businessId: string;
  taxType: 'vat' | 'percentage_tax' | 'income_tax';
  periodStart: Date;
  periodEnd: Date;
  filingType?: 'monthly' | 'quarterly' | 'annual';
}

export interface TaxValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  dataCompleteness: {
    totalTransactions: number;
    missingVatDetails: number;
    missingCategoryInfo: number;
    unclassifiedTransactions: number;
  };
}

function validateTaxInputs(input: TaxPeriodInput): TaxValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Period validation
  if (input.periodEnd < input.periodStart) {
    errors.push('End date cannot be before start date');
  }
  
  // Period length validation
  const periodDays = Math.ceil((input.periodEnd.getTime() - input.periodStart.getTime()) / (1000 * 60 * 60 * 24));
  if (input.taxType === 'vat' && input.filingType === 'monthly' && periodDays > 35) {
    errors.push('Monthly VAT period cannot exceed 35 days');
  }
  
  // Check for data completeness
  const completeness = checkDataCompleteness(input.businessId, input.periodStart, input.periodEnd);
  
  if (completeness.missingVatDetails > 0) {
    warnings.push(`${completeness.missingVatDetails} transactions missing VAT details`);
  }
  
  if (completeness.unclassifiedTransactions > 0) {
    warnings.push(`${completeness.unclassifiedTransactions} transactions not properly categorized`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    dataCompleteness: completeness
  };
}
```

## Example API Endpoint

### Tax Summary Generator Controller

```typescript
import { 
  Controller, 
  Post, 
  Get, 
  Query, 
  Body, 
  UseGuards,
  Param,
  HttpCode,
  HttpStatus
} from '@nestjs/common';
import { JwtAuthGuard } from '@/common/guards/auth.guard';
import { BusinessContextGuard } from '@/common/guards/business-context.guard';
import { TaxSummaryService } from '../services/tax-summary.service';
import { GenerateTaxSummaryDto } from '../dto/generate-tax-summary.dto';

@Controller('tax')
@UseGuards(JwtAuthGuard, BusinessContextGuard)
export class TaxSummaryController {
  constructor(private readonly taxService: TaxSummaryService) {}

  @Post('summary')
  @HttpCode(HttpStatus.OK)
  async generateTaxSummary(
    @Param('businessId') businessId: string,
    @Body() generateDto: GenerateTaxSummaryDto
  ) {
    return this.taxService.generateTaxSummary(businessId, generateDto);
  }

  @Get('summary/:summaryId')
  async getTaxSummary(
    @Param('businessId') businessId: string,
    @Param('summaryId') summaryId: string
  ) {
    return this.taxService.getTaxSummary(businessId, summaryId);
  }

  @Get('summaries')
  async getTaxSummaries(
    @Param('businessId') businessId: string,
    @Query('taxType') taxType?: string,
    @Query('year') year?: number
  ) {
    return this.taxService.getTaxSummaries(businessId, { taxType, year });
  }

  @Post('summary/:summaryId/approve')
  async approveTaxSummary(
    @Param('businessId') businessId: string,
    @Param('summaryId') summaryId: string,
    @Body('reviewerNotes') reviewerNotes?: string
  ) {
    return this.taxService.approveTaxSummary(businessId, summaryId, reviewerNotes);
  }

  @Get('summary/:summaryId/export')
  async exportTaxSummary(
    @Param('businessId') businessId: string,
    @Param('summaryId') summaryId: string,
    @Query('format') format: 'json' | 'pdf' = 'json'
  ) {
    return this.taxService.exportTaxSummary(businessId, summaryId, format);
  }
}

export class GenerateTaxSummaryDto {
  @IsEnum(['vat', 'percentage_tax', 'income_tax'])
  taxType: 'vat' | 'percentage_tax' | 'income_tax';

  @IsDateString()
  periodStart: string;

  @IsDateString()
  periodEnd: string;

  @IsOptional()
  @IsEnum(['monthly', 'quarterly', 'annual'])
  filingType?: 'monthly' | 'quarterly' | 'annual';

  @IsOptional()
  @IsBoolean()
  includeDetailedTransactions?: boolean = true;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedCategories?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  specialNotes?: string;
}
```

### Tax Summary Service

```typescript
@Injectable()
export class TaxSummaryService {
  constructor(
    @InjectRepository(TaxSummary) 
    private taxSummaryRepository: Repository<TaxSummary>,
    private vatCalculationService: VatCalculationService,
    private percentageTaxService: PercentageTaxService,
    private incomeTaxService: IncomeTaxService,
    private auditLogService: AuditLogService
  ) {}

  async generateTaxSummary(
    businessId: string, 
    generateDto: GenerateTaxSummaryDto
  ): Promise<TaxSummaryResponse> {
    
    // Validate inputs
    const validation = this.validateTaxSummaryRequest(generateDto);
    if (!validation.isValid) {
      throw new BadRequestException(validation.errors);
    }

    // Generate appropriate tax calculation
    let taxCalculation;
    switch (generateDto.taxType) {
      case 'vat':
        taxCalculation = await this.vatCalculationService.calculate(
          businessId, 
          generateDto.periodStart, 
          generateDto.periodEnd
        );
        break;
      case 'percentage_tax':
        taxCalculation = await this.percentageTaxService.calculate(
          businessId, 
          generateDto.periodStart, 
          generateDto.periodEnd
        );
        break;
      case 'income_tax':
        taxCalculation = await this.incomeTaxService.calculate(
          businessId, 
          generateDto.periodStart, 
          generateDto.periodEnd
        );
        break;
      default:
        throw new BadRequestException('Unsupported tax type');
    }

    // Create tax summary record
    const taxSummary = this.taxSummaryRepository.create({
      businessId,
      taxType: generateDto.taxType,
      periodStart: generateDto.periodStart,
      periodEnd: generateDto.periodEnd,
      status: 'draft',
      calculation: taxCalculation,
      validationWarnings: validation.warnings,
      specialNotes: generateDto.specialNotes,
      generatedBy: getCurrentUserId()
    });

    const savedSummary = await this.taxSummaryRepository.save(taxSummary);

    // Log generation
    await this.auditLogService.createLog({
      businessId,
      userId: getCurrentUserId(),
      action: 'TAX_SUMMARY_GENERATED',
      details: {
        taxType: generateDto.taxType,
        period: `${generateDto.periodStart} to ${generateDto.periodEnd}`,
        summaryId: savedSummary.id
      }
    });

    return this.formatTaxSummaryResponse(savedSummary);
  }
}
```

## Sample Output JSON

### VAT Tax Summary Example

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "businessId": "660e8400-e29b-41d4-a716-446655440000",
    "taxType": "vat",
    "period": {
      "start": "2024-01-01",
      "end": "2024-01-31",
      "filingType": "monthly",
      "dueDate": "2024-02-20",
      "formNumber": "2550M"
    },
    "status": "Draft – For Accountant Review",
    "generatedAt": "2024-02-01T10:30:00Z",
    "generatedBy": "accountant@company.com",
    "validation": {
      "isValid": true,
      "errors": [],
      "warnings": [
        "3 transactions missing VAT categorization",
        "Estimated input VAT for 2 transactions without receipts"
      ],
      "dataCompleteness": {
        "totalTransactions": 156,
        "withVatDetails": 153,
        "missingDetails": 3
      }
    },
    "calculation": {
      "output_vat": {
        "sales_categories": {
          "services": {
            "gross_sales": 850000.00,
            "vat_amount": 102000.00,
            "transaction_count": 45
          },
          "goods": {
            "gross_sales": 320000.00,
            "vat_amount": 38400.00,
            "transaction_count": 28
          }
        },
        "total_gross_sales": 1170000.00,
        "total_output_vat": 140400.00
      },
      "input_vat": {
        "purchase_categories": {
          "office_supplies": {
            "gross_purchases": 45000.00,
            "input_vat": 5400.00,
            "transaction_count": 12
          },
          "utilities": {
            "gross_purchases": 28000.00,
            "input_vat": 3360.00,
            "transaction_count": 4
          },
          "professional_services": {
            "gross_purchases": 120000.00,
            "input_vat": 14400.00,
            "transaction_count": 6
          }
        },
        "total_gross_purchases": 193000.00,
        "total_input_vat": 23160.00
      },
      "special_transactions": {
        "zero_rated_sales": {
          "amount": 0.00,
          "count": 0
        },
        "exempt_sales": {
          "amount": 0.00,
          "count": 0
        }
      },
      "computation": {
        "gross_output_vat": 140400.00,
        "total_input_vat": 23160.00,
        "net_vat_before_credits": 117240.00,
        "withholding_tax_credits": 8500.00,
        "vat_payable": 108740.00,
        "effective_rate": 0.0930
      }
    },
    "filingInformation": {
      "birForm": "2550M",
      "dueDate": "2024-02-20",
      "penaltyForLateFiling": 200.00,
      "interestRate": 0.20,
      "estimatedPayment": 108740.00
    },
    "reviewHistory": [],
    "supportingDocuments": [
      {
        "type": "sales_journal",
        "period": "2024-01-01 to 2024-01-31",
        "transactionCount": 73,
        "url": "/api/v1/reports/sales-journal?period=2024-01"
      },
      {
        "type": "purchase_journal",
        "period": "2024-01-01 to 2024-01-31",
        "transactionCount": 83,
        "url": "/api/v1/reports/purchase-journal?period=2024-01"
      }
    ]
  },
  "message": "VAT summary generated successfully. Ready for accountant review."
}
```

### Income Tax Summary Example

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "businessId": "660e8400-e29b-41d4-a716-446655440000",
    "taxType": "income_tax",
    "period": {
      "start": "2024-01-01",
      "end": "2024-12-31",
      "filingType": "annual",
      "dueDate": "2025-04-15",
      "formNumber": "1701"
    },
    "status": "Draft – For Accountant Review",
    "generatedAt": "2025-01-10T14:20:00Z",
    "calculation": {
      "income_computation": {
        "by_source": {
          "sales_income": {
            "amount": 12500000.00,
            "description": "Sales of goods and services"
          },
          "interest_income": {
            "amount": 85000.00,
            "description": "Bank interest income"
          },
          "rental_income": {
            "amount": 600000.00,
            "description": "Property rental income"
          },
          "other_income": {
            "amount": 45000.00,
            "description": "Miscellaneous income"
          }
        },
        "total": 13230000.00
      },
      "deduction_computation": {
        "by_category": {
          "cost_of_goods_sold": {
            "amount": 7200000.00,
            "description": "Direct costs of goods sold"
          },
          "operating_expenses": {
            "amount": 2850000.00,
            "description": "Operating and administrative expenses"
          },
          "depreciation": {
            "amount": 450000.00,
            "description": "Depreciation of fixed assets"
          },
          "interest_expense": {
            "amount": 280000.00,
            "description": "Interest on loans"
          },
          "business_taxes": {
            "amount": 380000.00,
            "description": "Local business taxes and permits"
          }
        },
        "total_deductions": 11160000.00
      },
      "taxable_income": 2070000.00,
      "tax_computation": {
        "tax_structure": "corporate",
        "tax_rate": 0.25,
        "taxable_income": 2070000.00,
        "tax_due": 517500.00,
        "applied_mcit": false,
        "mcit_amount": 264600.00,
        "tax_formula": "2,070,000.00 × 25% = 517,500.00"
      },
      "final_tax": 517500.00,
      "quarterly_installments": {
        "q1_paid": 120000.00,
        "q2_paid": 130000.00,
        "q3_paid": 125000.00,
        "q4_required": 142500.00,
        "total_paid": 375000.00,
        "balance_due": 142500.00
      }
    },
    "filingInformation": {
      "birForm": "1701",
      "dueDate": "2025-04-15",
      "extensionAvailable": true,
      "extensionDeadline": "2025-08-15"
    }
  },
  "message": "Annual income tax summary generated. Review quarterly payments before final submission."
}
```

This comprehensive tax summary generator ensures Philippine BIR compliance while providing detailed calculations, validation, and audit trails for accurate tax reporting and filing.