# Cash Flow Tracking & Forecasting Module - Digital CFO SaaS

## Module Overview

The cash flow module provides real-time visibility into business liquidity, historical performance analysis, and predictive forecasting to help Filipino MSMEs make informed financial decisions. The system integrates seamlessly with existing accounting data to generate accurate cash flow insights.

## Calculation Formulas

### 1. Current Cash Position Calculation

```
Current Cash Position = 
    Beginning Cash Balance
    + Cash Inflows (Current Period)
    - Cash Outflows (Current Period)

Where:
- Beginning Cash Balance = Previous day's ending cash balance
- Cash Inflows = 
    • Customer payments received
    • Sales revenue (cash)
    • Loan proceeds
    • Owner capital contributions
    • Investment income
- Cash Outflows = 
    • Supplier payments
    • Operating expenses
    • Loan repayments
    • Owner withdrawals
    • Tax payments
```

### 2. Monthly Cash Flow Summary

```
Net Monthly Cash Flow = Total Monthly Inflows - Total Monthly Outflows

Cash Flow Ratio = Total Monthly Inflows / Total Monthly Outflows
    (> 1.0 indicates positive cash flow, < 1.0 indicates cash burn)

Operating Cash Flow = Revenue - Operating Expenses
Free Cash Flow = Operating Cash Flow - Capital Expenditures

Cash Conversion Cycle = 
    Days Inventory Outstanding 
    + Days Sales Outstanding 
    - Days Payable Outstanding
```

### 3. 3-6 Month Projection Algorithm

```
Weighted Historical Average Method:
    - Recent 3 months: 50% weight
    - 4-6 months prior: 30% weight  
    - 7-12 months prior: 20% weight

Seasonal Adjustment Factor:
    SeasonalIndex = CurrentMonthHistorical / YearlyAverage

Projected Inflows = 
    (WeightedAvgInflows × SeasonalFactor) × GrowthRate
Projected Outflows = 
    (WeightedAvgOutflows × SeasonalFactor) × InflationRate

Growth Rate Calculation:
    GrowthRate = (CurrentMonthAvg / SameMonthLastYear) - 1

Confidence Interval:
    ± StandardDeviation × Z-Score (typically 1.96 for 95% confidence)
```

### 4. Negative Cash Flow Detection

```
Early Warning Indicators:
    - Cash Balance < 15 days of average monthly expenses
    - Projected negative cash flow in next 30-60 days
    - Cash Flow Ratio < 0.8 for 2+ consecutive months
    - Days Payable Outstanding > 60 days
    - Customer payment days increasing trend

Risk Score Calculation:
    RiskScore = (
        LiquidityRatio × 0.3 +
        CashFlowTrend × 0.25 +
        PaymentEfficiency × 0.25 +
        SeasonalVolatility × 0.2
    )
    
    Score < 60: High Risk
    Score 60-75: Medium Risk  
    Score > 75: Low Risk
```

## Database Schema Extensions

```sql
-- Cash Flow Daily Summary Table
CREATE TABLE cash_flow_daily (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    summary_date DATE NOT NULL,
    beginning_balance DECIMAL(20,2) NOT NULL,
    cash_inflows DECIMAL(20,2) NOT NULL DEFAULT 0.00,
    cash_outflows DECIMAL(20,2) NOT NULL DEFAULT 0.00,
    net_cash_flow DECIMAL(20,2) GENERATED ALWAYS AS (cash_inflows - cash_outflows) STORED,
    ending_balance DECIMAL(20,2) GENERATED ALWAYS AS (beginning_balance + net_cash_flow) STORED,
    customer_payments DECIMAL(20,2) DEFAULT 0.00,
    supplier_payments DECIMAL(20,2) DEFAULT 0.00,
    operating_expenses DECIMAL(20,2) DEFAULT 0.00,
    loan_transactions DECIMAL(20,2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, summary_date)
);

-- Cash Flow Monthly Summary
CREATE TABLE cash_flow_monthly (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    month_start_date DATE NOT NULL,
    month_end_date DATE NOT NULL,
    total_inflows DECIMAL(20,2) NOT NULL,
    total_outflows DECIMAL(20,2) NOT NULL,
    net_cash_flow DECIMAL(20,2) GENERATED ALWAYS AS (total_inflows - total_outflows) STORED,
    cash_flow_ratio DECIMAL(5,2) GENERATED ALWAYS AS (total_inflows / total_outflows) STORED,
    avg_daily_balance DECIMAL(20,2),
    min_balance DECIMAL(20,2),
    max_balance DECIMAL(20,2),
    days_negative_balance INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, month_start_date)
);

-- Cash Flow Forecasts
CREATE TABLE cash_flow_forecasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    forecast_period_start DATE NOT NULL,
    forecast_period_end DATE NOT NULL,
    projection_months INTEGER NOT NULL,
    methodology VARCHAR(50) NOT NULL, -- 'weighted_average', 'trend_analysis', 'seasonal_adjustment'
    confidence_level DECIMAL(3,2) DEFAULT 0.95,
    projected_inflows DECIMAL(20,2) NOT NULL,
    projected_outflows DECIMAL(20,2) NOT NULL,
    projected_net_flow DECIMAL(20,2) GENERATED ALWAYS AS (projected_inflows - projected_outflows) STORED,
    lower_bound DECIMAL(20,2), -- Confidence interval lower bound
    upper_bound DECIMAL(20,2), -- Confidence interval upper bound
    risk_score DECIMAL(5,2),
    assumptions JSONB, -- Growth rates, seasonal factors, etc.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Cash Flow Alerts
CREATE TABLE cash_flow_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL, -- 'low_balance', 'negative_projection', 'cash_burn'
    severity VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    alert_date DATE NOT NULL,
    threshold_days INTEGER, -- Days until issue
    current_value DECIMAL(20,2),
    threshold_value DECIMAL(20,2),
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Performance
CREATE INDEX idx_cash_flow_daily_business_date ON cash_flow_daily(business_id, summary_date DESC);
CREATE INDEX idx_cash_flow_monthly_business_month ON cash_flow_monthly(business_id, month_start_date DESC);
CREATE INDEX idx_cash_flow_forecasts_business_period ON cash_flow_forecasts(business_id, forecast_period_start DESC);
CREATE INDEX idx_cash_flow_alerts_business_active ON cash_flow_alerts(business_id, is_resolved, alert_date DESC);
```

## Example SQL Queries

### 1. Current Cash Position

```sql
-- Get current cash balance for a business
SELECT 
    business_id,
    summary_date as date,
    ending_balance as current_cash_balance,
    net_cash_flow as daily_change,
    cash_inflows,
    cash_outflows
FROM cash_flow_daily 
WHERE business_id = $1 
    AND summary_date = (
        SELECT MAX(summary_date) 
        FROM cash_flow_daily 
        WHERE business_id = $1
    );

-- Calculate cash position with recent transactions
WITH recent_transactions AS (
    SELECT 
        SUM(CASE WHEN te.debit_amount > 0 
                AND ca.account_type IN ('current_asset', 'cash') 
            THEN te.debit_amount 
            ELSE 0 END) as cash_in,
        SUM(CASE WHEN te.credit_amount > 0 
                AND ca.account_type IN ('current_asset', 'cash') 
            THEN te.credit_amount 
            ELSE 0 END) as cash_out
    FROM transactions t
    JOIN transaction_entries te ON t.id = te.transaction_id
    JOIN chart_of_accounts ca ON te.account_id = ca.id
    WHERE t.business_id = $1 
        AND t.transaction_date >= CURRENT_DATE - INTERVAL '7 days'
        AND t.status = 'posted'
)
SELECT 
    cfd.ending_balance + (COALESCE(rt.cash_in, 0) - COALESCE(rt.cash_out, 0)) as current_balance,
    COALESCE(rt.cash_in, 0) as recent_inflows,
    COALESCE(rt.cash_out, 0) as recent_outflows
FROM cash_flow_daily cfd
CROSS JOIN recent_transactions rt
WHERE cfd.business_id = $1 
    AND cfd.summary_date = (
        SELECT MAX(summary_date) 
        FROM cash_flow_daily 
        WHERE business_id = $1
    );
```

### 2. Monthly Income vs Expense Summary

```sql
-- Monthly cash flow summary for the past 12 months
WITH monthly_data AS (
    SELECT 
        DATE_TRUNC('month', summary_date) as month,
        SUM(cash_inflows) as total_inflows,
        SUM(cash_outflows) as total_outflows,
        SUM(net_cash_flow) as net_flow,
        AVG(ending_balance) as avg_balance,
        MIN(ending_balance) as min_balance,
        MAX(ending_balance) as max_balance,
        COUNT(CASE WHEN ending_balance < 0 THEN 1 END) as days_negative
    FROM cash_flow_daily
    WHERE business_id = $1 
        AND summary_date >= CURRENT_DATE - INTERVAL '12 months'
    GROUP BY DATE_TRUNC('month', summary_date)
)
SELECT 
    EXTRACT(MONTH FROM month) as month_num,
    TO_CHAR(month, 'Month YYYY') as month_name,
    total_inflows,
    total_outflows,
    net_flow,
    net_flow / total_outflows as cash_flow_ratio,
    avg_balance,
    min_balance,
    max_balance,
    days_negative,
    CASE 
        WHEN net_flow > 0 THEN 'Positive'
        WHEN net_flow < 0 THEN 'Negative'
        ELSE 'Neutral'
    END as cash_flow_status
FROM monthly_data
ORDER BY month DESC;

-- Category breakdown for current month
SELECT 
    ca.account_subtype as category,
    SUM(CASE WHEN te.debit_amount > 0 THEN te.debit_amount ELSE 0 END) as inflows,
    SUM(CASE WHEN te.credit_amount > 0 THEN te.credit_amount ELSE 0 END) as outflows,
    SUM(CASE WHEN te.debit_amount > 0 THEN te.debit_amount ELSE 0 END) - 
    SUM(CASE WHEN te.credit_amount > 0 THEN te.credit_amount ELSE 0 END) as net_flow
FROM transactions t
JOIN transaction_entries te ON t.id = te.transaction_id
JOIN chart_of_accounts ca ON te.account_id = ca.id
WHERE t.business_id = $1 
    AND DATE_TRUNC('month', t.transaction_date) = DATE_TRUNC('month', CURRENT_DATE)
    AND t.status = 'posted'
GROUP BY ca.account_subtype
ORDER BY net_flow DESC;
```

### 3. Historical Data for Forecasting

```sql
-- Get weighted historical averages for forecasting
WITH monthly_averages AS (
    SELECT 
        DATE_TRUNC('month', summary_date) as month,
        SUM(cash_inflows) as inflows,
        SUM(cash_outflows) as outflows,
        EXTRACT(MONTH FROM summary_date) as month_number,
        EXTRACT(YEAR FROM summary_date) as year
    FROM cash_flow_daily
    WHERE business_id = $1 
        AND summary_date >= CURRENT_DATE - INTERVAL '24 months'
    GROUP BY DATE_TRUNC('month', summary_date), EXTRACT(MONTH FROM summary_date), EXTRACT(YEAR FROM summary_date)
),
weighted_averages AS (
    SELECT 
        month_number,
        -- Recent 3 months (50% weight)
        AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '3 months' THEN inflows ELSE NULL END) as recent_inflows,
        AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '3 months' THEN outflows ELSE NULL END) as recent_outflows,
        -- 4-6 months prior (30% weight)
        AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '6 months' AND month < CURRENT_DATE - INTERVAL '3 months' THEN inflows ELSE NULL END) as mid_inflows,
        AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '6 months' AND month < CURRENT_DATE - INTERVAL '3 months' THEN outflows ELSE NULL END) as mid_outflows,
        -- 7-12 months prior (20% weight)
        AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '12 months' AND month < CURRENT_DATE - INTERVAL '6 months' THEN inflows ELSE NULL END) as older_inflows,
        AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '12 months' AND month < CURRENT_DATE - INTERVAL '6 months' THEN outflows ELSE NULL END) as older_outflows
    FROM monthly_averages
    GROUP BY month_number
)
SELECT 
    month_number,
    (COALESCE(recent_inflows, 0) * 0.5 + COALESCE(mid_inflows, 0) * 0.3 + COALESCE(older_inflows, 0) * 0.2) as weighted_inflows,
    (COALESCE(recent_outflows, 0) * 0.5 + COALESCE(mid_outflows, 0) * 0.3 + COALESCE(older_outflows, 0) * 0.2) as weighted_outflows
FROM weighted_averages
ORDER BY month_number;
```

### 4. Negative Cash Flow Detection

```sql
-- Detect potential cash flow issues
WITH cash_metrics AS (
    SELECT 
        AVG(ending_balance) as avg_balance,
        MIN(ending_balance) as min_balance,
        AVG(CASE WHEN net_cash_flow < 0 THEN net_cash_flow ELSE NULL END) as avg_negative_flow,
        COUNT(CASE WHEN ending_balance < 0 THEN 1 END) as negative_days,
        AVG(total_outflows) as avg_monthly_outflows
    FROM cash_flow_daily cfd
    WHERE business_id = $1 
        AND summary_date >= CURRENT_DATE - INTERVAL '3 months'
),
risk_indicators AS (
    SELECT 
        cm.avg_balance,
        cm.min_balance,
        cm.avg_negative_flow,
        cm.negative_days,
        cm.avg_monthly_outflows,
        cm.avg_balance / (cm.avg_monthly_outflows / 30) as cash_days,
        CASE 
            WHEN cm.avg_balance < (cm.avg_monthly_outflows / 30) * 15 THEN 'critical'
            WHEN cm.avg_balance < (cm.avg_monthly_outflows / 30) * 30 THEN 'high'
            WHEN cm.avg_balance < (cm.avg_monthly_outflows / 30) * 45 THEN 'medium'
            ELSE 'low'
        END as liquidity_risk
    FROM cash_metrics cm
)
SELECT 
    ri.*,
    CASE 
        WHEN ri.cash_days < 15 THEN 'Immediate attention required'
        WHEN ri.cash_days < 30 THEN 'Monitor closely'
        WHEN ri.negative_days > 5 THEN 'Cash flow instability detected'
        ELSE 'Cash position healthy'
    END as recommendation
FROM risk_indicators ri;
```

## Forecast Logic Pseudocode

### 1. Main Forecast Algorithm

```python
def generate_cash_flow_forecast(business_id, projection_months=6):
    """
    Generate 3-6 month cash flow forecast using weighted historical averages
    with seasonal adjustments and trend analysis
    """
    
    # Step 1: Gather historical data
    historical_data = get_historical_cash_flow(business_id, months=24)
    
    # Step 2: Calculate weighted averages
    weighted_averages = calculate_weighted_averages(historical_data)
    
    # Step 3: Apply seasonal adjustments
    seasonal_factors = calculate_seasonal_adjustments(historical_data)
    
    # Step 4: Calculate growth rates
    growth_rates = calculate_growth_trends(historical_data)
    
    # Step 5: Generate base projections
    base_projections = generate_base_projections(
        weighted_averages, 
        seasonal_factors, 
        growth_rates,
        projection_months
    )
    
    # Step 6: Apply business-specific adjustments
    adjusted_projections = apply_business_adjustments(
        base_projections,
        business_context(business_id)
    )
    
    # Step 7: Calculate confidence intervals
    confidence_intervals = calculate_confidence_intervals(
        adjusted_projections,
        historical_data
    )
    
    # Step 8: Detect risk scenarios
    risk_scenarios = identify_risk_scenarios(adjusted_projections)
    
    # Step 9: Generate recommendations
    recommendations = generate_cash_flow_recommendations(
        adjusted_projections,
        risk_scenarios
    )
    
    return {
        'projections': adjusted_projections,
        'confidence_intervals': confidence_intervals,
        'risk_scenarios': risk_scenarios,
        'recommendations': recommendations,
        'methodology': 'weighted_average_seasonal_adjustment',
        'confidence_level': 0.95,
        'generated_at': datetime.now()
    }

def calculate_weighted_averages(historical_data):
    """
    Calculate weighted averages giving more importance to recent data
    """
    weights = {
        'recent_3_months': 0.5,
        'months_4_to_6': 0.3,
        'months_7_to_12': 0.2
    }
    
    recent_3 = filter_months(historical_data, 0, 3)
    months_4_to_6 = filter_months(historical_data, 3, 6)
    months_7_to_12 = filter_months(historical_data, 6, 12)
    
    weighted_inflows = (
        average(recent_3.inflows) * weights['recent_3_months'] +
        average(months_4_to_6.inflows) * weights['months_4_to_6'] +
        average(months_7_to_12.inflows) * weights['months_7_to_12']
    )
    
    weighted_outflows = (
        average(recent_3.outflows) * weights['recent_3_months'] +
        average(months_4_to_6.outflows) * weights['months_4_to_6'] +
        average(months_7_to_12.outflows) * weights['months_7_to_12']
    )
    
    return {
        'inflows': weighted_inflows,
        'outflows': weighted_outflows
    }

def calculate_seasonal_adjustments(historical_data):
    """
    Calculate seasonal factors for each month
    """
    monthly_totals = {}
    
    for month in range(1, 13):
        month_data = filter_by_month(historical_data, month)
        yearly_averages = group_by_year(month_data)
        
        if yearly_averages:
            monthly_totals[month] = average(yearly_averages.values())
        else:
            monthly_totals[month] = 0
    
    overall_average = average(monthly_totals.values())
    
    seasonal_factors = {}
    for month, monthly_avg in monthly_totals.items():
        seasonal_factors[month] = monthly_avg / overall_average if overall_average > 0 else 1.0
    
    return seasonal_factors

def generate_base_projections(weighted_averages, seasonal_factors, growth_rates, months):
    """
    Generate base monthly projections
    """
    projections = []
    current_date = datetime.now()
    current_cash_balance = get_current_cash_balance(business_id)
    
    for month_offset in range(1, months + 1):
        projection_date = current_date + relativedelta(months=month_offset)
        month_number = projection_date.month
        
        # Apply seasonal factor
        seasonal_factor = seasonal_factors.get(month_number, 1.0)
        
        # Apply growth rate
        growth_rate = growth_rates.get('monthly_growth_rate', 0.0)
        
        # Calculate projected amounts
        projected_inflows = (
            weighted_averages['inflows'] * 
            seasonal_factor * 
            (1 + growth_rate) ** month_offset
        )
        
        projected_outflows = (
            weighted_averages['outflows'] * 
            seasonal_factor * 
            (1 + 0.02) ** month_offset  # 2% inflation assumption
        )
        
        projected_net_flow = projected_inflows - projected_outflows
        
        # Update running cash balance
        current_cash_balance += projected_net_flow
        
        projections.append({
            'month': projection_date.strftime('%Y-%m'),
            'projected_inflows': round(projected_inflows, 2),
            'projected_outflows': round(projected_outflows, 2),
            'projected_net_flow': round(projected_net_flow, 2),
            'projected_cash_balance': round(current_cash_balance, 2),
            'seasonal_factor': seasonal_factor,
            'growth_rate_applied': growth_rate
        })
    
    return projections

def identify_risk_scenarios(projections):
    """
    Identify potential cash flow risks in projections
    """
    risks = []
    
    for i, projection in enumerate(projections):
        # Check for negative cash balance
        if projection['projected_cash_balance'] < 0:
            risks.append({
                'type': 'negative_balance',
                'month': projection['month'],
                'severity': 'critical' if projection['projected_cash_balance'] < -50000 else 'high',
                'message': f"Projected negative cash balance of ₱{abs(projection['projected_cash_balance']):,.2f} in {projection['month']}",
                'recommendation': 'Consider arranging short-term financing or improving collections'
            })
        
        # Check for low cash balance (less than 15 days of expenses)
        avg_monthly_expenses = avg([p['projected_outflows'] for p in projections])
        days_of_cash = projection['projected_cash_balance'] / (avg_monthly_expenses / 30)
        
        if days_of_cash < 15:
            risks.append({
                'type': 'low_cash',
                'month': projection['month'],
                'severity': 'high' if days_of_cash < 7 else 'medium',
                'message': f"Low cash position: only {days_of_cash:.1f} days of operating expenses",
                'recommendation': 'Accelerate collections and review discretionary spending'
            })
        
        # Check for sustained cash burn
        if i >= 2:  # Check last 3 months
            recent_net_flows = [projections[j]['projected_net_flow'] for j in range(i-2, i+1)]
            if all(flow < 0 for flow in recent_net_flows):
                risks.append({
                    'type': 'sustained_burn',
                    'month': projection['month'],
                    'severity': 'high',
                    'message': f"Sustained cash burn for 3+ months ending {projection['month']}",
                    'recommendation': 'Immediate cost reduction measures required'
                })
    
    return risks
```

## Sample API Endpoint

### Cash Flow Forecast Endpoint

```typescript
// src/cash-flow/controllers/cash-flow.controller.ts
import { 
  Controller, 
  Get, 
  Post, 
  Query, 
  Body,
  UseGuards,
  Param 
} from '@nestjs/common';
import { JwtAuthGuard } from '@/common/guards/auth.guard';
import { BusinessContextGuard } from '@/common/guards/business-context.guard';
import { CashFlowService } from '../services/cash-flow.service';
import { GenerateForecastDto } from '../dto/generate-forecast.dto';

@Controller('cash-flow')
@UseGuards(JwtAuthGuard, BusinessContextGuard)
export class CashFlowController {
  constructor(private readonly cashFlowService: CashFlowService) {}

  @Get('current-position')
  async getCurrentCashPosition(@Param('businessId') businessId: string) {
    return this.cashFlowService.getCurrentPosition(businessId);
  }

  @Get('monthly-summary')
  async getMonthlySummary(
    @Param('businessId') businessId: string,
    @Query('months') months: number = 12
  ) {
    return this.cashFlowService.getMonthlySummary(businessId, months);
  }

  @Post('forecast')
  async generateForecast(
    @Param('businessId') businessId: string,
    @Body() forecastDto: GenerateForecastDto
  ) {
    return this.cashFlowService.generateForecast(businessId, forecastDto);
  }

  @Get('alerts')
  async getCashFlowAlerts(@Param('businessId') businessId: string) {
    return this.cashFlowService.getActiveAlerts(businessId);
  }

  @Get('projections/:months')
  async getCashFlowProjections(
    @Param('businessId') businessId: string,
    @Param('months') months: number = 6
  ) {
    return this.cashFlowService.getProjections(businessId, months);
  }
}

// Request/Response DTOs
export class GenerateForecastDto {
  @IsNumber()
  @Min(3)
  @Max(12)
  projectionMonths: number = 6;

  @IsEnum(['weighted_average', 'trend_analysis', 'seasonal_adjustment'])
  methodology: 'weighted_average' | 'trend_analysis' | 'seasonal_adjustment' = 'weighted_average';

  @IsOptional()
  @IsNumber()
  @Min(0.8)
  @Max(0.99)
  confidenceLevel?: number = 0.95;

  @IsOptional()
  @IsBoolean()
  includeRiskAnalysis?: boolean = true;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assumptions?: string[]; // Growth assumptions, market changes, etc.
}

export interface CashFlowForecastResponse {
  success: boolean;
  data: {
    businessId: string;
    generatedAt: string;
    methodology: string;
    confidenceLevel: number;
    projections: Array<{
      month: string;
      projectedInflows: number;
      projectedOutflows: number;
      projectedNetFlow: number;
      projectedCashBalance: number;
      lowerBound?: number;
      upperBound?: number;
      riskLevel: 'low' | 'medium' | 'high' | 'critical';
    }>;
    riskScenarios: Array<{
      type: string;
      severity: string;
      month: string;
      message: string;
      recommendation: string;
    }>;
    recommendations: string[];
    summary: {
      averageMonthlyCashFlow: number;
      endingBalanceProjection: number;
      monthsWithNegativeCashFlow: number;
      overallRiskScore: number;
    };
  };
}

// API Call Example
/*
POST /api/v1/cash-flow/forecast
Authorization: Bearer <token>
X-Business-Id: <business-id>
Content-Type: application/json

{
  "projectionMonths": 6,
  "methodology": "weighted_average",
  "confidenceLevel": 0.95,
  "includeRiskAnalysis": true,
  "assumptions": [
    "Expected 15% growth in Q2 due to seasonal demand",
    "New client acquisition in May",
    "Planned equipment purchase in June"
  ]
}
*/
```

This comprehensive cash flow tracking and forecasting module provides Filipino MSMEs with the financial intelligence needed to maintain healthy cash positions, anticipate cash shortages, and make data-driven business decisions.