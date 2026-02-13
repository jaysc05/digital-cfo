# Digital CFO - 30-Day MVP Build Plan

## Executive Summary

This document defines the minimum viable product (MVP) scope for launching Digital CFO with **10 paying customers within 30 days**. The plan focuses on core bookkeeping and tax compliance features while deferring advanced integrations and automation.

---

## Final MVP Feature List (V1 - 30 Days)

### Must-Have Features for Launch

| Feature | Priority | Description |
|---------|----------|-------------|
| **User Authentication** | P0 | Email/password login, JWT tokens, business assignment |
| **Business Setup** | P0 | Business creation, TIN capture, industry selection |
| **Chart of Accounts** | P0 | Pre-built PH-compliant COA template |
| **Income Recording** | P0 | Manual income entry with customer, amount, date, category |
| **Expense Recording** | P0 | Manual expense entry with supplier, amount, date, category |
| **Invoice Generation** | P0 | Create, view, send invoices (manual delivery) |
| **Payment Recording** | P0 | Record payments received against invoices |
| **Basic Dashboard** | P0 | Cash position, monthly income/expense summary |
| **VAT Summary** | P0 | Calculate output VAT, input VAT, net VAT payable |
| **Income Tax Summary** | P0 | Calculate annual taxable income and tax due |

### Supporting Infrastructure

| Feature | Priority | Description |
|---------|----------|-------------|
| **Audit Logging** | P0 | Log all financial record changes |
| **Multi-tenant Isolation** | P0 | Row-level security for business data |
| **Basic Validation** | P0 | Input validation on all financial entries |
| **Error Handling** | P0 | Global exception handling with user-friendly messages |

---

## Features Removed for Later Versions

### V2 (Months 4-6)
- GCash/PayMaya API integration
- Bank statement import
- Automated invoice email delivery
- Cash flow forecasting (AI)
- Receivables/Payables tracking
- Percentage tax calculations
- Mobile app (PWA)
- Multi-user roles (accountants, viewers)

### V3 (Months 7-12)
- Payroll module
- Inventory management
- Loan/credit recommendations
- Advanced reporting
- Budget vs actual
- Bank reconciliation
- API for third-party integrations

---

## 4-Week Build Roadmap

### Week 1: Foundation & Authentication

**Goal**: Core infrastructure, auth, and business setup

| Day | Task | Deliverable |
|-----|------|-------------|
| 1 | Project setup & folder structure | NestJS project initialized |
| 2 | Database schema - core tables | Users, businesses, chart_of_accounts tables |
| 3 | Authentication service | JWT login/register endpoints |
| 4 | Business creation flow | Business setup endpoint with TIN |
| 5 | Pre-built COA seeding | Philippine-compliant chart of accounts |
| 6 | Auth guard & multi-tenancy | Request-level business context |
| 7 | **Week 1 Review** | Working auth + business setup |

**Week 1 Deliverable**: Users can register, login, create a business, and see pre-built chart of accounts

---

### Week 2: Core Bookkeeping

**Goal**: Income and expense recording

| Day | Task | Deliverable |
|-----|------|-------------|
| 8 | Income DTOs & validation | Input validation rules |
| 9 | Income CRUD endpoints | Create, read, update income |
| 10 | Expense DTOs & validation | Input validation rules |
| 11 | Expense CRUD endpoints | Create, read, update expenses |
| 12 | Transaction double-entry logic | Automatic COA entries |
| 13 | Audit logging interceptor | Log all changes |
| 14 | **Week 2 Review** | Working income/expense recording |

**Week 2 Deliverable**: Users can record income and expenses with proper accounting entries

---

### Week 3: Invoices & Payments

**Goal**: Invoice generation and payment tracking

| Day | Task | Deliverable |
|-----|------|-------------|
| 15 | Invoice DTOs & validation | Invoice creation validation |
| 16 | Invoice generation endpoint | Create invoice with line items |
| 17 | Invoice calculation logic | Subtotal, VAT, total computation |
| 18 | Payment recording | Record payments received |
| 19 | Payment-invoice linking | Apply payments to invoices |
| 20 | Basic dashboard queries | Cash position, monthly totals |
| 21 | **Week 3 Review** | Working invoicing + payments |

**Week 3 Deliverable**: Users can create invoices, record payments, view basic dashboard

---

### Week 4: Tax Summaries & Launch Prep

**Goal**: Tax calculations and MVP polish

| Day | Task | Deliverable |
|-----|------|-------------|
| 22 | VAT calculation service | Output VAT - Input VAT = Net VAT |
| 23 | VAT summary endpoint | Monthly VAT summary JSON |
| 24 | Income tax calculation | Gross income - Deductions = Taxable |
| 25 | Income tax summary endpoint | Annual tax summary JSON |
| 26 | Error handling polish | User-friendly error messages |
| 27 | API documentation | Swagger/OpenAPI docs |
| 28 | Basic UI - login + dashboard | Minimum viable frontend |
| 29 | Testing & bug fixes | Fix critical issues |
| 30 | **MVP Launch** | Deploy to production |

**Week 4 Deliverable**: Full tax summaries ready, MVP deployed

---

## Exact Coding Order

### Phase 1: Infrastructure First (Days 1-3)

```
1.1 Initialize NestJS project
    - npm init
    - Install dependencies (typeorm, pg, class-validator, etc.)
    - Set up folder structure

1.2 Create database entities
    - users.entity.ts
    - businesses.entity.ts  
    - roles.entity.ts
    - business_users.entity.ts

1.3 Set up PostgreSQL connection
    - config/database.config.ts
    - Run migrations

1.4 Create auth module
    - auth.service.ts (register, login)
    - auth.controller.ts
    - jwt.strategy.ts
```

### Phase 2: Business Foundation (Days 4-7)

```
2.1 Business module
    - businesses.service.ts
    - businesses.controller.ts
    - business creation with TIN

2.2 Chart of Accounts module
    - chart_of_accounts.entity.ts
    - seeding service (Philippine COA)
    - accounts.controller.ts

2.3 Multi-tenancy guard
    - business-context.guard.ts
    - Request-scoped business ID
```

### Phase 3: Bookkeeping Core (Days 8-14)

```
3.1 Income module
    - income.entity.ts
    - create-income.dto.ts
    - income.controller.ts
    - income.service.ts

3.2 Expense module
    - expense.entity.ts
    - create-expense.dto.ts
    - expense.controller.ts
    - expense.service.ts

3.3 Transaction entries (double-entry)
    - transaction.entity.ts
    - transaction_entries.entity.ts
    - Auto-create entries on income/expense

3.4 Audit logging
    - audit-log.entity.ts
    - audit.interceptor.ts
```

### Phase 4: Invoicing (Days 15-21)

```
4.1 Invoice module
    - invoice.entity.ts
    - invoice-item.entity.ts
    - create-invoice.dto.ts
    - invoice calculation logic
    - invoice.controller.ts

4.2 Payment module
    - payment.entity.ts
    - invoice-payments.entity.ts
    - payment.controller.ts
    - payment application logic

4.3 Dashboard queries
    - cash-position query
    - monthly-summary query
```

### Phase 5: Tax Calculations (Days 22-28)

```
5.1 VAT module
    - vat-calculation.service.ts
    - vat-summary.controller.ts
    - Monthly VAT computation

5.2 Income Tax module
    - income-tax-calculation.service.ts
    - income-tax-summary.controller.ts
    - Annual tax computation

5.3 Summary export
    - JSON export endpoint
    - PDF-ready structure
```

### Phase 6: Polish & Deploy (Days 29-30)

```
6.1 Error handling
    - Global exception filter
    - Custom error classes

6.2 API documentation
    - Swagger decorators
    - OpenAPI spec

6.3 Basic frontend
    - Login page
    - Dashboard view
    - Income/expense entry forms
    - Invoice list view

6.4 Production deployment
    - Docker setup
    - CI/CD pipeline
    - Environment configuration
```

---

## Mocked & Postponed Items

### Can Be Mocked for MVP

| Feature | Mock Approach | Impact |
|---------|---------------|--------|
| **Payment Gateway** | Manual payment entry only | No real-time GCash/PayMaya |
| **Bank Import** | CSV upload manual parse | No auto-bank sync |
| **Email Service** | Console log emails | No real email delivery |
| **PDF Generation** | JSON export only | No PDF download |
| **Mobile App** | Web responsive only | Mobile browser only |

### Can Be Postponed (Not in MVP)

| Feature | Postpone Reason | Est. Effort |
|---------|-----------------|-------------|
| GCash API integration | Requires partner application | 2 weeks |
| PayMaya API integration | Requires partner application | 2 weeks |
| Bank statement import | Manual entry sufficient | 1 week |
| Cash flow forecasting | Historical data needed first | 1 week |
| Receivables tracking | Invoice status sufficient | 1 week |
| Multi-user roles | Single user OK for MVP | 3 days |
| Automated notifications | Manual follow-up OK | 2 days |
| Mobile PWA | Browser access OK | 1 week |

---

## Minimal Feature Scope for 10 Paying Businesses

### What 10 Businesses Actually Need

```
✓ Register and login
✓ Create their business profile (TIN, industry)
✓ Record income manually
✓ Record expenses manually  
✓ Generate simple invoices
✓ Record payments received
✓ See cash position (income - expense)
✓ See monthly summary
✓ Calculate VAT (manual entry data)
✓ Calculate income tax estimate
✓ Export data as JSON
```

### What They DON'T Need (Yet)

```
✗ No real payment gateway integration
✗ No bank sync
✗ No automated emails
✗ No forecasting
✗ No receivables aging
✗ No multi-user access
✗ No mobile app
✗ No advanced reports
```

### Pricing Model (MVP)

| Tier | Price | Features |
|------|-------|----------|
| **Free Trial** | ₱0 | 30 days, full features |
| **Starter** | ₱499/mo | 1 business, all features |
| **Professional** | ₱999/mo | 3 businesses, priority support |

**Revenue Target**: ₱4,990-9,990/month from 10 customers

---

## Technical Task Checklist

### Week 1: Foundation ✓

- [ ] Initialize NestJS project with TypeScript
- [ ] Set up PostgreSQL with TypeORM
- [ ] Create users, businesses, roles tables
- [ ] Implement JWT authentication
- [ ] Create login/register endpoints
- [ ] Seed Philippine chart of accounts
- [ ] Set up multi-tenant middleware
- [ ] Configure environment variables

### Week 2: Bookkeeping ✓

- [ ] Create income entity and CRUD
- [ ] Create expense entity and CRUD
- [ ] Implement double-entry transaction logic
- [ ] Add input validation (class-validator)
- [ ] Create audit logging interceptor
- [ ] Add business context to all requests
- [ ] Write unit tests for income/expense

### Week 3: Invoicing ✓

- [ ] Create invoice entity with items
- [ ] Implement invoice calculation (subtotal/VAT/total)
- [ ] Create payment entity
- [ ] Link payments to invoices
- [ ] Build dashboard queries
- [ ] Add basic frontend pages

### Week 4: Tax & Launch ✓

- [ ] Implement VAT calculation service
- [ ] Create VAT summary endpoint
- [ ] Implement income tax calculation
- [ ] Create tax summary endpoint
- [ ] Add error handling
- [ ] Set up Swagger documentation
- [ ] Deploy to production
- [ ] User acceptance testing

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| **Scope creep** | Lock feature list, defer to V2 |
| **Integration delays** | Use manual entry, mock integrations |
| **Database issues** | Use managed PostgreSQL (Neon/Supabase) |
| **Testing gaps** | Focus on critical path tests only |
| **Launch delays** | Cut non-essential features first |

---

## Success Criteria

**Day 30 Launch:**
- [ ] Users can register and create businesses
- [ ] Income and expenses can be recorded
- [ ] Invoices can be generated
- [ ] Payments can be recorded
- [ ] Basic dashboard shows cash position
- [ ] VAT and income tax summaries work
- [ ] API documented with Swagger
- [ ] Deployed to production URL
- [ ] 10 businesses onboarded and paying

---

*This MVP plan prioritizes speed to market while delivering genuine value: automated bookkeeping and tax calculations for Filipino micro-enterprises.*