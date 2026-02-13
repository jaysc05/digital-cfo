# Accounting Module API Design - Digital CFO SaaS

## API Route Definitions

### Base Path: `/api/v1/accounting`

### 1. Income Records Management

#### Create Income Record
```
POST /income
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Get Income Records (Paginated)
```
GET /income?page=1&limit=20&startDate=2024-01-01&endDate=2024-12-31&category=sales&customerId=uuid
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Get Single Income Record
```
GET /income/:incomeId
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Update Income Record
```
PUT /income/:incomeId
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Delete Income Record
```
DELETE /income/:incomeId
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

### 2. Expense Records Management

#### Create Expense Record
```
POST /expenses
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Get Expense Records (Paginated)
```
GET /expenses?page=1&limit=20&startDate=2024-01-01&endDate=2024-12-31&category=supplies&supplierId=uuid
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Update Expense Record
```
PUT /expenses/:expenseId
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Delete Expense Record
```
DELETE /expenses/:expenseId
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

### 3. Invoice Management

#### Generate Invoice
```
POST /invoices
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Get Invoices
```
GET /invoices?status=unpaid&dueDate=2024-12-31&customer=customer_name
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Get Invoice Details
```
GET /invoices/:invoiceId
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Update Invoice
```
PUT /invoices/:invoiceId
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Send Invoice (Email)
```
POST /invoices/:invoiceId/send
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Void Invoice
```
POST /invoices/:invoiceId/void
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

### 4. Payment Recording

#### Record Payment
```
POST /payments
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Get Payments
```
GET /payments?startDate=2024-01-01&endDate=2024-12-31&method=gcash&status=confirmed
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Apply Payment to Invoice
```
POST /payments/:paymentId/apply
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

#### Refund Payment
```
POST /payments/:paymentId/refund
Content-Type: application/json
Authorization: Bearer <access_token>
X-Business-Id: <business_id>
```

## Request/Response Examples

### 1. Create Income Record

#### Request
```json
POST /api/v1/accounting/income
{
  "incomeDate": "2024-02-15",
  "customerName": "Juan Dela Cruz Enterprises",
  "customerTin": "123456789012",
  "description": "Website development services - Q1 2024",
  "amount": 50000.00,
  "vatType": "vat",
  "vatAmount": 6000.00,
  "ewtAmount": 1500.00,
  "category": "services",
  "paymentMethod": "bank_transfer",
  "receiptNumber": "OR-2024-00123",
  "notes": "Partial payment for web development project"
}
```

#### Response
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "incomeNumber": "INC-2024-00123",
    "businessId": "660e8400-e29b-41d4-a716-446655440000",
    "incomeDate": "2024-02-15",
    "customerName": "Juan Dela Cruz Enterprises",
    "customerTin": "123456789012",
    "description": "Website development services - Q1 2024",
    "amount": 50000.00,
    "vatType": "vat",
    "vatAmount": 6000.00,
    "ewtAmount": 1500.00,
    "netAmount": 42500.00,
    "category": "services",
    "paymentMethod": "bank_transfer",
    "receiptNumber": "OR-2024-00123",
    "status": "posted",
    "transactionId": "770e8400-e29b-41d4-a716-446655440000",
    "createdBy": "880e8400-e29b-41d4-a716-446655440000",
    "createdAt": "2024-02-15T10:30:00Z",
    "updatedAt": "2024-02-15T10:30:00Z"
  },
  "message": "Income record created successfully"
}
```

### 2. Create Expense Record

#### Request
```json
POST /api/v1/accounting/expenses
{
  "expenseDate": "2024-02-10",
  "supplierName": "Manila Office Supplies Corp",
  "supplierTin": "987654321098",
  "description": "Office supplies and stationery - February 2024",
  "amount": 8500.00,
  "vatType": "vat",
  "inputVat": 960.00,
  "category": "office_supplies",
  "paymentMethod": "cash",
  "officialReceiptNumber": "OR-MOSC-2024-0456",
  "expenseType": "operational",
  "notes": "Monthly office supplies restocking"
}
```

#### Response
```json
{
  "success": true,
  "data": {
    "id": "990e8400-e29b-41d4-a716-446655440000",
    "expenseNumber": "EXP-2024-00089",
    "businessId": "660e8400-e29b-41d4-a716-446655440000",
    "expenseDate": "2024-02-10",
    "supplierName": "Manila Office Supplies Corp",
    "supplierTin": "987654321098",
    "description": "Office supplies and stationery - February 2024",
    "amount": 8500.00,
    "vatType": "vat",
    "inputVat": 960.00,
    "netAmount": 7540.00,
    "category": "office_supplies",
    "paymentMethod": "cash",
    "officialReceiptNumber": "OR-MOSC-2024-0456",
    "expenseType": "operational",
    "status": "posted",
    "transactionId": "101e8400-e29b-41d4-a716-446655440000",
    "createdBy": "880e8400-e29b-41d4-a716-446655440000",
    "createdAt": "2024-02-10T14:20:00Z",
    "updatedAt": "2024-02-10T14:20:00Z"
  },
  "message": "Expense record created successfully"
}
```

### 3. Generate Invoice

#### Request
```json
POST /api/v1/accounting/invoices
{
  "customerName": "Maria Santos Trading",
  "customerAddress": {
    "street": "123 Rizal Avenue",
    "city": "Manila",
    "province": "Metro Manila",
    "postalCode": "1000",
    "country": "Philippines"
  },
  "customerTin": "456789012345",
  "customerEmail": "billing@santos-trading.com",
  "issueDate": "2024-02-15",
  "dueDate": "2024-03-01",
  "items": [
    {
      "description": "Digital marketing services - Social media management",
      "quantity": 1,
      "unitPrice": 25000.00,
      "discount": 0.00,
      "vatRate": 0.12,
      "vatAmount": 3000.00,
      "totalAmount": 28000.00
    },
    {
      "description": "SEO optimization services",
      "quantity": 1,
      "unitPrice": 15000.00,
      "discount": 1000.00,
      "vatRate": 0.12,
      "vatAmount": 1680.00,
      "totalAmount": 15680.00
    }
  ],
  "subtotal": 40000.00,
  "discountAmount": 1000.00,
  "vatAmount": 4680.00,
  "totalAmount": 43680.00,
  "terms": "Payment due within 15 days from invoice date. Late payment will incur 2% monthly interest.",
  "notes": "Please reference invoice number when making payment."
}
```

#### Response
```json
{
  "success": true,
  "data": {
    "id": "111e8400-e29b-41d4-a716-446655440000",
    "invoiceNumber": "INV-2024-00034",
    "businessId": "660e8400-e29b-41d4-a716-446655440000",
    "customerName": "Maria Santos Trading",
    "customerAddress": {
      "street": "123 Rizal Avenue",
      "city": "Manila",
      "province": "Metro Manila",
      "postalCode": "1000",
      "country": "Philippines"
    },
    "customerTin": "456789012345",
    "customerEmail": "billing@santos-trading.com",
    "issueDate": "2024-02-15",
    "dueDate": "2024-03-01",
    "items": [
      {
        "id": "121e8400-e29b-41d4-a716-446655440000",
        "description": "Digital marketing services - Social media management",
        "quantity": 1,
        "unitPrice": 25000.00,
        "discount": 0.00,
        "vatRate": 0.12,
        "vatAmount": 3000.00,
        "totalAmount": 28000.00
      },
      {
        "id": "131e8400-e29b-41d4-a716-446655440000",
        "description": "SEO optimization services",
        "quantity": 1,
        "unitPrice": 15000.00,
        "discount": 1000.00,
        "vatRate": 0.12,
        "vatAmount": 1680.00,
        "totalAmount": 15680.00
      }
    ],
    "subtotal": 40000.00,
    "discountAmount": 1000.00,
    "vatAmount": 4680.00,
    "totalAmount": 43680.00,
    "status": "draft",
    "terms": "Payment due within 15 days from invoice date. Late payment will incur 2% monthly interest.",
    "notes": "Please reference invoice number when making payment.",
    "createdBy": "880e8400-e29b-41d4-a716-446655440000",
    "createdAt": "2024-02-15T11:00:00Z",
    "updatedAt": "2024-02-15T11:00:00Z"
  },
  "message": "Invoice generated successfully"
}
```

### 4. Record Payment

#### Request
```json
POST /api/v1/accounting/payments
{
  "paymentDate": "2024-02-28",
  "customerName": "Maria Santos Trading",
  "paymentMethod": "gcash",
  "amount": 43680.00,
  "referenceNumber": "GCOVR-2024-999123",
  "description": "Payment for invoice INV-2024-00034",
  "invoiceIds": ["111e8400-e29b-41d4-a716-446655440000"]
}
```

#### Response
```json
{
  "success": true,
  "data": {
    "id": "141e8400-e29b-41d4-a716-446655440000",
    "paymentNumber": "PAY-2024-00078",
    "businessId": "660e8400-e29b-41d4-a716-446655440000",
    "paymentDate": "2024-02-28",
    "customerName": "Maria Santos Trading",
    "paymentMethod": "gcash",
    "amount": 43680.00,
    "referenceNumber": "GCOVR-2024-999123",
    "description": "Payment for invoice INV-2024-00034",
    "status": "confirmed",
    "transactionId": "151e8400-e29b-41d4-a716-446655440000",
    "createdBy": "880e8400-e29b-41d4-a716-446655440000",
    "appliedPayments": [
      {
        "invoiceId": "111e8400-e29b-41d4-a716-446655440000",
        "invoiceNumber": "INV-2024-00034",
        "amountApplied": 43680.00,
        "appliedAt": "2024-02-28T15:30:00Z"
      }
    ],
    "createdAt": "2024-02-28T15:30:00Z",
    "updatedAt": "2024-02-28T15:30:00Z"
  },
  "message": "Payment recorded successfully"
}
```

## Validation Rules

### Income Record Validation
```typescript
// src/accounting/dto/create-income.dto.ts
import { 
  IsString, 
  IsDate, 
  IsNumber, 
  IsEnum, 
  IsOptional, 
  IsNotEmpty,
  MaxLength,
  Min,
  Max,
  Matches,
  ValidateNested 
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateIncomeDto {
  @IsDate()
  @Type(() => Date)
  incomeDate: Date;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  customerName: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{12}$/, { message: 'TIN must be exactly 12 digits' })
  customerTin?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  amount: number;

  @IsEnum(['vat', 'non-vat', 'vat-exempt', 'zero-rated'])
  vatType: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  vatAmount?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  ewtAmount?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  category: string;

  @IsEnum(['cash', 'bank_transfer', 'gcash', 'paymaya', 'check', 'other'])
  paymentMethod: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  receiptNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
```

### Expense Record Validation
```typescript
// src/accounting/dto/create-expense.dto.ts
export class CreateExpenseDto {
  @IsDate()
  @Type(() => Date)
  expenseDate: Date;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  supplierName: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{12}$/, { message: 'TIN must be exactly 12 digits' })
  supplierTin?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  amount: number;

  @IsEnum(['vat', 'non-vat', 'vat-exempt', 'zero-rated'])
  vatType: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  inputVat?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  category: string;

  @IsEnum(['cash', 'bank_transfer', 'gcash', 'paymaya', 'check', 'other'])
  paymentMethod: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  officialReceiptNumber?: string;

  @IsEnum(['operational', 'capital', 'administrative', 'personal'])
  expenseType: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
```

### Invoice Validation
```typescript
// src/accounting/dto/create-invoice.dto.ts
export class InvoiceItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  quantity: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  unitPrice: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  discount?: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(1)
  vatRate: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  vatAmount: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  totalAmount: number;
}

export class CustomerAddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  street: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  province: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;
}

export class CreateInvoiceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  customerName: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CustomerAddressDto)
  customerAddress?: CustomerAddressDto;

  @IsOptional()
  @IsString()
  @Matches(/^\d{12}$/, { message: 'TIN must be exactly 12 digits' })
  customerTin?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  customerEmail?: string;

  @IsDate()
  @Type(() => Date)
  issueDate: Date;

  @IsDate()
  @Type(() => Date)
  dueDate: Date;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items: InvoiceItemDto[];

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  subtotal: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  discountAmount?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999.99)
  vatAmount: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  totalAmount: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  terms?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
```

### Payment Validation
```typescript
// src/accounting/dto/create-payment.dto.ts
export class CreatePaymentDto {
  @IsDate()
  @Type(() => Date)
  paymentDate: Date;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  customerName: string;

  @IsEnum(['cash', 'bank_transfer', 'gcash', 'paymaya', 'check', 'credit_card', 'other'])
  paymentMethod: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999.99)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  referenceNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  invoiceIds?: string[];
}
```

## Business Logic Flow

### 1. Income Record Creation Flow

```mermaid
sequenceDiagram
    participant Client
    participant API as API Gateway
    participant Auth as Auth Guard
    participant Controller as Income Controller
    participant Service as Income Service
    participant DB as Database
    participant Audit as Audit Service
    participant Transaction as Transaction Service

    Client->>API: POST /income (with auth token)
    API->>Auth: Validate JWT token
    Auth->>Auth: Check business access
    Auth->>Controller: Pass authenticated request
    Controller->>Service: createIncome(createIncomeDto)
    
    Service->>Service: validateBusinessRules()
    Service->>Service: calculateTaxAmounts()
    Service->>Transaction: createTransaction()
    Transaction->>DB: Insert transaction & entries
    DB-->>Transaction: Success
    Transaction-->>Service: Transaction ID
    
    Service->>DB: Insert income record
    DB-->>Service: Income record created
    Service->>Audit: logIncomeCreation()
    Audit->>DB: Insert audit log
    
    Service-->>Controller: Income record data
    Controller-->>Client: 201 Created with income data
```

### 2. Expense Record Creation Flow

```mermaid
sequenceDiagram
    participant Client
    participant Controller as Expense Controller
    participant Service as Expense Service
    participant TaxService as Tax Calculation Service
    participant Transaction as Transaction Service
    participant DB as Database
    participant Audit as Audit Service

    Client->>Controller: POST /expenses
    Controller->>Service: createExpense(expenseDto)
    
    Service->>TaxService: calculateInputVat(expenseDto)
    TaxService->>TaxService: validateVATCompliance()
    TaxService-->>Service: Calculated amounts
    
    Service->>Service: validateExpenseCategory()
    Service->>Transaction: createExpenseTransaction()
    Transaction->>DB: Insert debit/credit entries
    DB-->>Transaction: Transaction recorded
    
    Service->>DB: Insert expense record
    DB-->>Service: Expense record created
    Service->>Audit: logExpenseCreation()
    Service-->>Controller: Success response
    Controller-->>Client: Expense record data
```

### 3. Invoice Generation Flow

```mermaid
sequenceDiagram
    participant Client
    participant Controller as Invoice Controller
    participant Service as Invoice Service
    participant Validation as Validation Service
    participant Numbering as Invoice Numbering Service
    participant DB as Database
    participant Audit as Audit Service
    participant Notification as Notification Service

    Client->>Controller: POST /invoices
    Controller->>Service: generateInvoice(invoiceDto)
    
    Service->>Validation: validateInvoiceData()
    Validation->>Validation: checkCustomerInfo()
    Validation->>Validation: calculateTotals()
    Validation->>Validation: validateVATCalculations()
    Validation-->>Service: Validation passed
    
    Service->>Numbering: generateInvoiceNumber(businessId)
    Numbering->>Numbering: getNextSequenceNumber()
    Numbering-->>Service: Invoice number
    
    Service->>DB: Insert invoice record
    DB-->>Service: Invoice created
    
    opt Invoice has due date > today
        Service->>DB: Create receivable record
    end
    
    Service->>Audit: logInvoiceGeneration()
    Service->>Notification: sendInvoiceNotification()
    
    Service-->>Controller: Invoice data
    Controller-->>Client: Invoice generated
```

### 4. Payment Recording Flow

```mermaid
sequenceDiagram
    participant Client
    participant Controller as Payment Controller
    participant Service as Payment Service
    participant Invoice as Invoice Service
    participant Transaction as Transaction Service
    participant Receivable as Receivable Service
    participant DB as Database
    participant Audit as Audit Service

    Client->>Controller: POST /payments
    Controller->>Service: recordPayment(paymentDto)
    
    Service->>Invoice: validateInvoices(paymentDto.invoiceIds)
    Invoice->>Invoice: checkInvoiceStatus()
    Invoice->>Invoice: calculateDueAmounts()
    Invoice-->>Service: Invoice validation results
    
    Service->>Service: validatePaymentAmount()
    Service->>Transaction: createPaymentTransaction()
    Transaction->>DB: Insert payment transaction
    DB-->>Transaction: Transaction created
    
    Service->>DB: Insert payment record
    DB-->>Service: Payment recorded
    
    Service->>Receivable: updateReceivables(payment)
    Receivable->>DB: Update receivable balances
    DB-->>Receivable: Balances updated
    
    Service->>Invoice: updateInvoiceStatus()
    Invoice->>DB: Update invoice status to 'paid'/'partially_paid'
    
    Service->>Audit: logPaymentRecording()
    Service-->>Controller: Payment data
    Controller-->>Client: Payment recorded
```

### 5. Update/Delete with Audit Trail Flow

```mermaid
sequenceDiagram
    participant Client
    participant Controller as Base Controller
    participant Service as Base Service
    participant Audit as Audit Service
    participant DB as Database

    Client->>Controller: PUT /income/:id OR DELETE /income/:id
    Controller->>Service: updateIncome() OR deleteIncome()
    
    Service->>DB: SELECT current record
    DB-->>Service: Current record data
    Service->>Service: validateBusinessRules()
    Service->>Service: calculateNewValues() // for update
    
    opt Update operation
        Service->>Audit: logBeforeState(currentRecord)
        Service->>DB: UPDATE record
        DB-->>Service: Updated record
        Service->>Audit: logAfterState(updatedRecord)
    else Delete operation
        Service->>Audit: logBeforeState(currentRecord)
        Service->>DB: SOFT DELETE (set status = 'deleted')
        DB-->>Service: Record soft deleted
    end
    
    Service->>Service: handleTransactionUpdates() // if needed
    Service->>Audit: logOperationComplete()
    
    Service-->>Controller: Success response
    Controller-->>Client: Updated/Deleted record response
```

### Error Handling Flow

```typescript
// src/accounting/exceptions/accounting.exceptions.ts
export class InsufficientBalanceException extends BadRequestException {
  constructor(accountId: string, availableBalance: number, requestedAmount: number) {
    super(`Insufficient balance in account ${accountId}. Available: ${availableBalance}, Requested: ${requestedAmount}`);
  }
}

export class InvoiceAlreadyPaidException extends ConflictException {
  constructor(invoiceNumber: string) {
    super(`Invoice ${invoiceNumber} is already fully paid`);
  }
}

export class InvalidVATCalculationException extends BadRequestException {
  constructor(expectedAmount: number, providedAmount: number) {
    super(`Invalid VAT calculation. Expected: ${expectedAmount}, Provided: ${providedAmount}`);
  }
}

export class DuplicateReceiptNumberException extends ConflictException {
  constructor(receiptNumber: string) {
    super(`Receipt number ${receiptNumber} already exists for this business`);
  }
}

export class UnauthorizedBusinessAccessException extends ForbiddenException {
  constructor(action: string) {
    super(`You are not authorized to perform ${action} on this business data`);
  }
}
```

This comprehensive API design ensures robust accounting operations with proper validation, audit trails, and business logic enforcement for the Digital CFO platform.