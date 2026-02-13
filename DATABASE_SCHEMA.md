# Database Schema Design - Digital CFO SaaS

## ERD Overview

The database follows a multi-tenant architecture with business-level data isolation. The core entities revolve around financial transactions and accounting principles, supporting double-entry bookkeeping with proper audit trails.

```
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│     Users       │──────▶│   UserRoles     │       │     Roles       │
└─────────────────┘       └─────────────────┘◀──────└─────────────────┘
         │                         │
         ▼                         │
┌─────────────────┐               │
│  BusinessUsers  │               │
└─────────────────┘               │
         │                         │
         ▼                         │
┌─────────────────┐               │
│    Businesses   │◀──────────────┘
└─────────────────┘
         │
         ▼
┌─────────────────┐    ┌─────────────────┐
│ ChartOfAccounts │    │   Transactions  │──────▶ TransactionEntries
└─────────────────┘    └─────────────────┘
         │                        │
         ▼                        ▼
┌─────────────────┐    ┌─────────────────┐
│ IncomeRecords   │    │   Expenses      │
└─────────────────┘    └─────────────────┘
         │                        │
         ▼                        ▼
┌─────────────────┐    ┌─────────────────┐
│    Invoices     │    │   Payments      │
└─────────────────┘    └─────────────────┘
         │                        │
         ▼                        ▼
┌─────────────────┐    ┌─────────────────┐
│ Receivables     │    │   Payables      │
└─────────────────┘    └─────────────────┘
         │                        │
         ▼                        ▼
┌─────────────────┐    ┌─────────────────┐
│   TaxSummaries  │    │   AuditLogs     │
└─────────────────┘    └─────────────────┘
```

## Table Definitions

### 1. Users and Authentication

```sql
-- Users table - stores all platform users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Roles table - defines system roles
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) UNIQUE NOT NULL, -- 'admin', 'owner', 'accountant', 'viewer'
    description TEXT,
    permissions JSONB NOT NULL DEFAULT '[]', -- Array of permission strings
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- BusinessUsers table - manages user-business relationships
CREATE TABLE business_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_active BOOLEAN DEFAULT true,
    invited_at TIMESTAMP WITH TIME ZONE,
    joined_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, business_id)
);
```

### 2. Business Management

```sql
-- Businesses table - multi-tenant core
CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_name VARCHAR(255) NOT NULL,
    business_type VARCHAR(100) NOT NULL, -- 'sole_proprietorship', 'corporation', 'partnership'
    tax_identification_number VARCHAR(13) UNIQUE,
    business_address JSONB NOT NULL, -- Structured address data
    contact_information JSONB,
    industry_code VARCHAR(10), -- PSIC code
    fiscal_year_start DATE DEFAULT '2024-01-01',
    base_currency VARCHAR(3) DEFAULT 'PHP',
    is_active BOOLEAN DEFAULT true,
    subscription_plan VARCHAR(50) DEFAULT 'free',
    settings JSONB DEFAULT '{}', -- Business-specific settings
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 3. Chart of Accounts

```sql
-- Chart of Accounts - standardized for Philippine businesses
CREATE TABLE chart_of_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    account_code VARCHAR(20) NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- 'asset', 'liability', 'equity', 'revenue', 'expense'
    account_subtype VARCHAR(100), -- 'current_asset', 'fixed_asset', 'accounts_receivable', etc.
    description TEXT,
    parent_account_id UUID REFERENCES chart_of_accounts(id),
    is_active BOOLEAN DEFAULT true,
    balance DECIMAL(20,2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, account_code),
    UNIQUE(business_id, account_name)
);
```

### 4. Financial Transactions

```sql
-- Transactions header table
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    transaction_number VARCHAR(50) NOT NULL,
    transaction_date DATE NOT NULL,
    transaction_type VARCHAR(50) NOT NULL, -- 'income', 'expense', 'invoice_payment', 'bill_payment', 'journal_entry'
    reference_number VARCHAR(100),
    description TEXT,
    total_amount DECIMAL(20,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'PHP',
    exchange_rate DECIMAL(10,6) DEFAULT 1.000000,
    status VARCHAR(20) DEFAULT 'posted', -- 'draft', 'posted', 'voided'
    created_by UUID REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, transaction_number)
);

-- Transaction entries - double-entry bookkeeping
CREATE TABLE transaction_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
    debit_amount DECIMAL(20,2) DEFAULT 0.00,
    credit_amount DECIMAL(20,2) DEFAULT 0.00,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CHECK (debit_amount > 0 OR credit_amount > 0),
    CHECK (NOT (debit_amount > 0 AND credit_amount > 0))
);
```

### 5. Income and Expense Records

```sql
-- Income records
CREATE TABLE income_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    income_date DATE NOT NULL,
    customer_name VARCHAR(255),
    customer_tin VARCHAR(13),
    description TEXT NOT NULL,
    amount DECIMAL(20,2) NOT NULL,
    vat_type VARCHAR(20) DEFAULT 'non-vat', -- 'vat', 'non-vat', 'vat-exempt'
    vat_amount DECIMAL(20,2) DEFAULT 0.00,
    ewt_amount DECIMAL(20,2) DEFAULT 0.00, -- Expanded withholding tax
    category VARCHAR(100),
    payment_method VARCHAR(50), -- 'cash', 'bank', 'gcash', 'paymaya'
    receipt_number VARCHAR(100),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Expense records
CREATE TABLE expense_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    expense_date DATE NOT NULL,
    supplier_name VARCHAR(255),
    supplier_tin VARCHAR(13),
    description TEXT NOT NULL,
    amount DECIMAL(20,2) NOT NULL,
    vat_type VARCHAR(20) DEFAULT 'non-vat',
    vat_amount DECIMAL(20,2) DEFAULT 0.00,
    input_vat DECIMAL(20,2) DEFAULT 0.00,
    category VARCHAR(100),
    payment_method VARCHAR(50),
    official_receipt_number VARCHAR(100),
    expense_type VARCHAR(50), -- 'operational', 'capital', 'administrative'
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6. Invoices and Payments

```sql
-- Invoices
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    invoice_number VARCHAR(50) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_address JSONB,
    customer_tin VARCHAR(13),
    customer_email VARCHAR(255),
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    items JSONB NOT NULL, -- Array of invoice items
    subtotal DECIMAL(20,2) NOT NULL,
    vat_amount DECIMAL(20,2) DEFAULT 0.00,
    total_amount DECIMAL(20,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'draft', -- 'draft', 'sent', 'paid', 'overdue', 'voided'
    terms TEXT,
    notes TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, invoice_number)
);

-- Payments received
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    payment_number VARCHAR(50) NOT NULL,
    payment_date DATE NOT NULL,
    customer_name VARCHAR(255),
    payment_method VARCHAR(50) NOT NULL,
    amount DECIMAL(20,2) NOT NULL,
    reference_number VARCHAR(100),
    description TEXT,
    status VARCHAR(20) DEFAULT 'received',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, payment_number)
);

-- Invoice-Payment relationships
CREATE TABLE invoice_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    amount_applied DECIMAL(20,2) NOT NULL,
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 7. Receivables and Payables

```sql
-- Accounts Receivable
CREATE TABLE receivables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    customer_name VARCHAR(255) NOT NULL,
    customer_tin VARCHAR(13),
    original_amount DECIMAL(20,2) NOT NULL,
    balance_amount DECIMAL(20,2) NOT NULL,
    due_date DATE NOT NULL,
    aging_days INTEGER GENERATED ALWAYS AS (
        CASE 
            WHEN balance_amount > 0 THEN CURRENT_DATE - due_date
            ELSE NULL 
        END
    ) STORED,
    status VARCHAR(20) DEFAULT 'outstanding', -- 'outstanding', 'overdue', 'paid', 'written_off'
    last_payment_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Accounts Payable
CREATE TABLE payables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    supplier_name VARCHAR(255) NOT NULL,
    supplier_tin VARCHAR(13),
    reference_document VARCHAR(100), -- Invoice number, PO number
    original_amount DECIMAL(20,2) NOT NULL,
    balance_amount DECIMAL(20,2) NOT NULL,
    due_date DATE NOT NULL,
    aging_days INTEGER GENERATED ALWAYS AS (
        CASE 
            WHEN balance_amount > 0 THEN CURRENT_DATE - due_date
            ELSE NULL 
        END
    ) STORED,
    status VARCHAR(20) DEFAULT 'outstanding', -- 'outstanding', 'overdue', 'paid', 'disputed'
    category VARCHAR(100),
    last_payment_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 8. Tax Management

```sql
-- Tax Periods and Summaries
CREATE TABLE tax_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    tax_type VARCHAR(50) NOT NULL, -- 'vat', 'percentage_tax', 'income_tax', 'ewt'
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    filing_deadline DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'open', -- 'open', 'calculated', 'filed', 'paid'
    total_gross DECIMAL(20,2) DEFAULT 0.00,
    total_vat DECIMAL(20,2) DEFAULT 0.00,
    total_input_vat DECIMAL(20,2) DEFAULT 0.00,
    tax_due DECIMAL(20,2) DEFAULT 0.00,
    penalties DECIMAL(20,2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, tax_type, period_start, period_end)
);

-- Tax Summaries
CREATE TABLE tax_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    tax_period_id UUID REFERENCES tax_periods(id) ON DELETE CASCADE,
    tax_type VARCHAR(50) NOT NULL,
    taxable_income DECIMAL(20,2) DEFAULT 0.00,
    tax_rate DECIMAL(5,4) DEFAULT 0.0000,
    tax_amount DECIMAL(20,2) DEFAULT 0.00,
    withholding_tax DECIMAL(20,2) DEFAULT 0.00,
    summary_data JSONB, -- Detailed breakdown
    generated_by UUID REFERENCES users(id),
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 9. Audit and Logging

```sql
-- Audit Logs for all data changes
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    operation VARCHAR(20) NOT NULL, -- 'INSERT', 'UPDATE', 'DELETE'
    old_values JSONB,
    new_values JSONB,
    changed_fields JSONB, -- Array of field names that changed
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    session_id VARCHAR(255)
);

-- System Logs for operations
CREATE TABLE system_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
    level VARCHAR(20) NOT NULL, -- 'ERROR', 'WARN', 'INFO', 'DEBUG'
    category VARCHAR(100) NOT NULL, -- 'auth', 'payment', 'calculation', 'integration'
    message TEXT NOT NULL,
    details JSONB,
    user_id UUID REFERENCES users(id),
    ip_address INET,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

## Relationships Summary

### Primary Foreign Key Relationships
1. **users → business_users → businesses** (Many-to-Many through business_users)
2. **businesses → chart_of_accounts** (One-to-Many)
3. **businesses → transactions → transaction_entries** (One-to-Many to Many)
4. **transactions → income_records, expense_records, payments** (One-to-One optional)
5. **invoices → invoice_payments → payments** (Many-to-Many)
6. **invoices → receivables** (One-to-One)
7. **transactions → transaction_entries → chart_of_accounts** (Many-to-One)
8. **tax_periods → tax_summaries** (One-to-Many)

## Indexing Strategy

### Primary Indexes (Automatically created)
- All PRIMARY KEY columns
- All UNIQUE constraints

### Essential Performance Indexes

```sql
-- Multi-tenant isolation indexes
CREATE INDEX idx_businesses_id ON businesses(id);
CREATE INDEX idx_users_id ON users(id);

-- User and role management
CREATE INDEX idx_business_users_user_id ON business_users(user_id);
CREATE INDEX idx_business_users_business_id ON business_users(business_id);
CREATE INDEX idx_business_users_role_id ON business_users(role_id);

-- Financial transaction queries
CREATE INDEX idx_transactions_business_date ON transactions(business_id, transaction_date DESC);
CREATE INDEX idx_transactions_business_type ON transactions(business_id, transaction_type);
CREATE INDEX idx_transactions_status ON transactions(status);

-- Transaction entries for reporting
CREATE INDEX idx_transaction_entries_transaction ON transaction_entries(transaction_id);
CREATE INDEX idx_transaction_entries_account ON transaction_entries(account_id);
CREATE INDEX idx_transaction_entries_account_date ON transaction_entries(account_id) 
    INCLUDE (debit_amount, credit_amount);

-- Income and expense reporting
CREATE INDEX idx_income_records_business_date ON income_records(business_id, income_date DESC);
CREATE INDEX idx_expense_records_business_date ON expense_records(business_id, expense_date DESC);
CREATE INDEX idx_income_records_category ON income_records(category);
CREATE INDEX idx_expense_records_category ON expense_records(category);

-- Invoice and payment tracking
CREATE INDEX idx_invoices_business_status ON invoices(business_id, status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_payments_business_date ON payments(business_id, payment_date DESC);

-- Receivables and payables aging
CREATE INDEX idx_receivables_business_due ON receivables(business_id, due_date);
CREATE INDEX idx_receivables_status ON receivables(status);
CREATE INDEX idx_payables_business_due ON payables(business_id, due_date);
CREATE INDEX idx_payables_status ON payables(status);

-- Tax reporting
CREATE INDEX idx_tax_periods_business_type ON tax_periods(business_id, tax_type);
CREATE INDEX idx_tax_periods_deadline ON tax_periods(filing_deadline);
CREATE INDEX idx_tax_summaries_period ON tax_summaries(tax_period_id);

-- Audit trail queries
CREATE INDEX idx_audit_logs_business_timestamp ON audit_logs(business_id, timestamp DESC);
CREATE INDEX idx_audit_logs_table_record ON audit_logs(table_name, record_id);
CREATE INDEX idx_audit_logs_operation ON audit_logs(operation);

-- System monitoring
CREATE INDEX idx_system_logs_business_level ON system_logs(business_id, level);
CREATE INDEX idx_system_logs_category ON system_logs(category);
CREATE INDEX idx_system_logs_timestamp ON system_logs(timestamp DESC);

-- Full-text search indexes (if needed)
CREATE INDEX idx_businesses_name_search ON businesses USING gin(to_tsvector('english', business_name));
CREATE INDEX idx_transactions_description_search ON transactions USING gin(to_tsvector('english', description));
```

### Composite Indexes for Complex Queries

```sql
-- Financial statements generation
CREATE INDEX idx_financial_stmt_accounts ON chart_of_accounts(business_id, account_type, account_subtype);
CREATE INDEX idx_financial_stmt_entries ON transaction_entries(account_id) 
    INCLUDE (debit_amount, credit_amount, created_at);

-- Aging reports
CREATE INDEX idx_aging_receivables ON receivables(business_id, status, due_date) 
    INCLUDE (balance_amount, customer_name);
CREATE INDEX idx_aging_payables ON payables(business_id, status, due_date) 
    INCLUDE (balance_amount, supplier_name);

-- Tax calculations
CREATE INDEX idx_tax_calc_income ON income_records(business_id, income_date, vat_type) 
    INCLUDE (amount, vat_amount);
CREATE INDEX idx_tax_calc_expense ON expense_records(business_id, expense_date, vat_type) 
    INCLUDE (amount, input_vat);
```

## Data Isolation Strategy

### Row-Level Security (RLS) Implementation
```sql
-- Enable RLS on all business-specific tables
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE chart_of_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE receivables ENABLE ROW LEVEL SECURITY;
ALTER TABLE payables ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policy example for businesses table
CREATE POLICY business_isolation ON businesses
    FOR ALL TO application_role
    USING (id = current_setting('app.current_business_id')::uuid);
```

This schema provides a robust foundation for the Digital CFO platform, ensuring proper normalization, data isolation, and optimal performance for financial reporting queries while maintaining auditability and compliance requirements.