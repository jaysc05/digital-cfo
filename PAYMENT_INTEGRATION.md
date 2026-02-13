# Payment Integration Architecture - Digital CFO SaaS

## Integration Overview

The payment integration architecture provides a unified interface for handling multiple Philippine payment channels including GCash, PayMaya, and bank transfers. The system follows a provider-agnostic approach with secure webhook handling, real-time payment verification, and automated reconciliation processes.

## Integration Flow Diagram

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Customer      │    │   Digital CFO   │    │   Payment       │
│   App/Web       │    │   Backend       │    │   Provider      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │ 1. Initiate Payment   │                       │
         │ ──────────────────────▶│                       │
         │                       │ 2. Create Payment     │
         │                       │ ──────────────────────▶│
         │                       │                       │
         │                       │ 3. Payment Redirect    │
         │                       │ ◀─────────────────────│
         │                       │                       │
         │ 4. Redirect to        │                       │
         │    Payment Provider   │                       │
         │ ◀─────────────────────│                       │
         │                       │                       │
         │ 5. Complete Payment   │                       │
         │ ──────────────────────▶│                       │
         │                       │                       │
         │                       │ 6. Process Payment     │
         │                       │                       │
         │                       │ 7. Webhook Notification│
         │                       │ ◀─────────────────────│
         │                       │                       │
         │                       │ 8. Verify & Update     │
         │                       │                       │
         │ 9. Payment Status     │                       │
         │ ◀─────────────────────│                       │
```

## Provider Integration Architecture

### 1. Abstract Payment Provider Interface

```typescript
// src/payment-integration/interfaces/payment-provider.interface.ts
export interface PaymentProvider {
  name: string;
  initialize(credentials: PaymentCredentials): Promise<void>;
  
  // Payment creation
  createPayment(request: PaymentRequest): Promise<PaymentResponse>;
  
  // Payment verification
  verifyPayment(paymentId: string): Promise<PaymentVerification>;
  
  // Webhook handling
  processWebhook(payload: any, headers: any): Promise<WebhookResult>;
  
  // Refund processing
  processRefund(paymentId: string, amount: number): Promise<RefundResponse>;
  
  // Account verification
  verifyAccount(accountDetails: AccountDetails): Promise<AccountVerification>;
  
  // Status checking
  getPaymentStatus(paymentId: string): Promise<PaymentStatus>;
}

export interface PaymentRequest {
  businessId: string;
  customerId?: string;
  amount: number;
  currency: string;
  description: string;
  referenceNumber: string;
  returnUrl?: string;
  webhookUrl?: string;
  metadata?: Record<string, any>;
  idempotencyKey: string;
}

export interface PaymentResponse {
  paymentId: string;
  referenceNumber: string;
  status: PaymentStatus;
  providerPaymentId: string;
  redirectUrl?: string;
  qrCodeData?: string;
  paymentMethod: string;
  expiresAt?: Date;
  metadata?: Record<string, any>;
}

export interface WebhookResult {
  eventType: string;
  paymentId: string;
  status: PaymentStatus;
  amount: number;
  processedAt: Date;
  providerReference: string;
  metadata: Record<string, any>;
  isDuplicate: boolean;
}
```

### 2. Provider Implementations

#### GCash Integration

```typescript
// src/payment-integration/providers/gcash.provider.ts
import { PaymentProvider, PaymentRequest, PaymentResponse } from '../interfaces/payment-provider.interface';
import { HttpClient } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { CryptoService } from '@/services/crypto.service';

@Injectable()
export class GCashProvider implements PaymentProvider {
  name = 'gcash';
  private apiBaseUrl: string;
  private clientId: string;
  private clientSecret: string;
  private webhooksSecret: string;

  constructor(
    private httpService: HttpClient,
    private configService: ConfigService,
    private cryptoService: CryptoService
  ) {
    this.apiBaseUrl = this.configService.get('GCASH_API_URL');
    this.clientId = this.configService.get('GCASH_CLIENT_ID');
    this.clientSecret = this.configService.get('GCASH_CLIENT_SECRET');
    this.webhooksSecret = this.configService.get('GCASH_WEBHOOKS_SECRET');
  }

  async initialize(credentials: PaymentCredentials): Promise<void> {
    this.clientId = credentials.clientId;
    this.clientSecret = credentials.clientSecret;
    this.webhooksSecret = credentials.webhooksSecret;
    
    // Test connectivity
    await this.testConnection();
  }

  async createPayment(request: PaymentRequest): Promise<PaymentResponse> {
    const accessToken = await this.getAccessToken();
    
    const gcashRequest = {
      order: {
        orderTitle: request.description,
        orderAmount: {
          currency: request.currency,
          value: request.amount.toString()
        },
        orderNote: `Ref: ${request.referenceNumber}`,
        notifyURL: request.webhookUrl,
        returnUrl: request.returnUrl
      },
      paymentNotifyURL: request.webhookUrl,
      paymentParams: {
        merchantUserId: request.customerId || 'guest'
      },
      env: {
        terminalType: 'WEB',
        osType: 'WEB',
        osVersion: '1.0.0'
      }
    };

    try {
      const response = await this.httpService.post(
        `${this.apiBaseUrl}/v3/online/pay`,
        gcashRequest,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'X-Client-Id': this.clientId,
            'Request-ID': request.idempotencyKey
          }
        }
      ).toPromise();

      const data = response.data;

      return {
        paymentId: data.acquirerOrderId,
        referenceNumber: request.referenceNumber,
        status: this.mapGCashStatus(data.orderStatus),
        providerPaymentId: data.orderId,
        redirectUrl: data.checkoutUrl,
        paymentMethod: 'gcash',
        expiresAt: new Date(data.orderExpireTime),
        metadata: {
          gcashOrderId: data.orderId,
          paymentUrl: data.checkoutUrl
        }
      };
    } catch (error) {
      throw new PaymentProviderException('GCash payment creation failed', error);
    }
  }

  async verifyPayment(paymentId: string): Promise<PaymentVerification> {
    const accessToken = await this.getAccessToken();
    
    const response = await this.httpService.get(
      `${this.apiBaseUrl}/v3/online/query`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Client-Id': this.clientId
        },
        params: {
          orderId: paymentId
        }
      }
    ).toPromise();

    const data = response.data;

    return {
      paymentId: data.acquirerOrderId,
      status: this.mapGCashStatus(data.orderStatus),
      amount: parseFloat(data.orderAmount.value),
      currency: data.orderAmount.currency,
      providerReference: data.orderId,
      verifiedAt: new Date(),
      verificationData: data
    };
  }

  async processWebhook(payload: any, headers: any): Promise<WebhookResult> {
    // Verify webhook signature
    const signature = headers['x-alipay-signature'];
    const isValidSignature = await this.verifyWebhookSignature(payload, signature);
    
    if (!isValidSignature) {
      throw new WebhookVerificationException('Invalid GCash webhook signature');
    }

    const eventData = payload;
    
    // Check for duplicate webhook processing
    const isDuplicate = await this.checkDuplicateWebhook(
      eventData.notifyId,
      eventData.orderId
    );

    return {
      eventType: eventData.notifyType,
      paymentId: eventData.acquirerOrderId,
      status: this.mapGCashStatus(eventData.orderStatus),
      amount: parseFloat(eventData.orderAmount.value),
      processedAt: new Date(eventData.gmtCreate),
      providerReference: eventData.orderId,
      metadata: {
        notifyId: eventData.notifyId,
        gcashData: eventData
      },
      isDuplicate
    };
  }

  private async getAccessToken(): Promise<string> {
    const response = await this.httpService.post(
      `${this.apiBaseUrl}/v3/online/oauth`,
      {
        grantType: 'client_credentials',
        clientId: this.clientId,
        clientSecret: this.clientSecret
      }
    ).toPromise();

    return response.data.accessToken;
  }

  private async verifyWebhookSignature(payload: any, signature: string): Promise<boolean> {
    const expectedSignature = this.cryptoService.generateHmacSHA256(
      JSON.stringify(payload),
      this.webhooksSecret
    );
    
    return signature === expectedSignature;
  }

  private mapGCashStatus(gcashStatus: string): PaymentStatus {
    const statusMap = {
      'SUCCESS': 'completed',
      'FAIL': 'failed',
      'PROCESSING': 'processing',
      'WAIT_PAY': 'pending',
      'CANCEL': 'cancelled',
      'REFUND': 'refunded'
    };
    
    return statusMap[gcashStatus] || 'unknown';
  }
}
```

#### PayMaya Integration

```typescript
// src/payment-integration/providers/paymaya.provider.ts
@Injectable()
export class PayMayaProvider implements PaymentProvider {
  name = 'paymaya';
  private apiBaseUrl: string;
  private publicKey: string;
  private secretKey: string;
  private webhooksSecret: string;

  constructor(
    private httpService: HttpClient,
    private configService: ConfigService,
    private cryptoService: CryptoService
  ) {
    this.apiBaseUrl = this.configService.get('PAYMAYA_API_URL');
    this.publicKey = this.configService.get('PAYMAYA_PUBLIC_KEY');
    this.secretKey = this.configService.get('PAYMAYA_SECRET_KEY');
    this.webhooksSecret = this.configService.get('PAYMAYA_WEBHOOKS_SECRET');
  }

  async createPayment(request: PaymentRequest): Promise<PaymentResponse> {
    const checkoutRequest = {
      totalAmount: {
        amount: request.amount,
        currency: request.currency
      },
      buyer: {
        firstName: request.customerId || 'Customer',
        lastName: 'Name'
      },
      items: [{
        name: request.description,
        quantity: 1,
        totalAmount: {
          amount: request.amount,
          currency: request.currency
        }
      }],
      requestReferenceNumber: request.referenceNumber,
      redirectUrl: {
        success: request.returnUrl,
        failure: request.returnUrl,
        cancel: request.returnUrl
      },
      webhook: {
        successUrl: request.webhookUrl,
        failureUrl: request.webhookUrl
      },
      metadata: request.metadata
    };

    try {
      const response = await this.httpService.post(
        `${this.apiBaseUrl}/v1/checkouts`,
        checkoutRequest,
        {
          headers: {
            'Authorization': `Basic ${Buffer.from(this.secretKey).toString('base64')}`,
            'Content-Type': 'application/json',
            'X-Request-Id': request.idempotencyKey
          }
        }
      ).toPromise();

      const data = response.data;

      return {
        paymentId: data.checkoutId,
        referenceNumber: request.referenceNumber,
        status: this.mapPayMayaStatus(data.status),
        providerPaymentId: data.checkoutId,
        redirectUrl: data.redirectUrl,
        paymentMethod: 'paymaya',
        expiresAt: new Date(data.expiredAt),
        metadata: {
          paymayaCheckoutId: data.checkoutId,
          paymentUrl: data.redirectUrl
        }
      };
    } catch (error) {
      throw new PaymentProviderException('PayMaya payment creation failed', error);
    }
  }

  async processWebhook(payload: any, headers: any): Promise<WebhookResult> {
    // Verify PayMaya webhook signature
    const signature = headers['x-paymaya-signature'];
    const isValidSignature = await this.verifyWebhookSignature(payload, signature);
    
    if (!isValidSignature) {
      throw new WebhookVerificationException('Invalid PayMaya webhook signature');
    }

    const eventData = payload;

    // Check for duplicate processing
    const isDuplicate = await this.checkDuplicateWebhook(
      eventData.id,
      eventData.checkoutId
    );

    return {
      eventType: eventData.event,
      paymentId: eventData.checkoutId,
      status: this.mapPayMayaStatus(eventData.status),
      amount: eventData.totalAmount?.amount || 0,
      processedAt: new Date(eventData.processedAt),
      providerReference: eventData.checkoutId,
      metadata: {
        paymayaWebhookId: eventData.id,
        paymayaData: eventData
      },
      isDuplicate
    };
  }

  private mapPayMayaStatus(paymayaStatus: string): PaymentStatus {
    const statusMap = {
      'PAYMENT_SUCCESS': 'completed',
      'PAYMENT_FAILED': 'failed',
      'CHECKOUT_PENDING': 'pending',
      'CHECKOUT_EXPIRED': 'expired',
      'PAYMENT_EXPIRED': 'expired',
      'REFUNDED': 'refunded',
      'VOIDED': 'voided'
    };
    
    return statusMap[paymayaStatus] || 'unknown';
  }

  private async verifyWebhookSignature(payload: any, signature: string): Promise<boolean> {
    const expectedSignature = this.cryptoService.generateHmacSHA256(
      JSON.stringify(payload),
      this.webhooksSecret
    );
    
    return signature === expectedSignature;
  }
}
```

## Webhook Processing Logic

### 1. Webhook Ingestion Service

```typescript
// src/payment-integration/services/webhook-processor.service.ts
@Injectable()
export class WebhookProcessorService {
  constructor(
    private paymentService: PaymentService,
    private idempotencyService: IdempotencyService,
    private auditLogService: AuditLogService,
    private logger: Logger
  ) {}

  async processWebhook(
    providerName: string,
    payload: any,
    headers: any,
    rawBody: string
  ): Promise<WebhookProcessingResult> {
    const startTime = Date.now();
    const webhookId = generateUUID();
    
    try {
      // Log incoming webhook
      await this.logger.logWebhook({
        id: webhookId,
        provider: providerName,
        headers: this.sanitizeHeaders(headers),
        payload: this.sanitizePayload(payload),
        receivedAt: new Date()
      });

      // Get provider instance
      const provider = this.getProvider(providerName);
      
      // Process webhook
      const webhookResult = await provider.processWebhook(payload, headers);
      
      // Handle idempotency
      if (webhookResult.isDuplicate) {
        await this.handleDuplicateWebhook(webhookResult, webhookId);
        return {
          success: true,
          message: 'Duplicate webhook processed successfully',
          webhookId,
          processingTime: Date.now() - startTime
        };
      }

      // Process payment update
      await this.processPaymentUpdate(webhookResult, providerName);

      // Update webhook tracking
      await this.updateWebhookTracking(webhookId, webhookResult, 'processed');

      return {
        success: true,
        message: 'Webhook processed successfully',
        webhookId,
        processingTime: Date.now() - startTime
      };

    } catch (error) {
      // Log error
      await this.updateWebhookTracking(webhookId, null, 'error', error.message);
      
      // Re-throw for controller to handle
      throw error;
    }
  }

  private async processPaymentUpdate(
    webhookResult: WebhookResult, 
    providerName: string
  ): Promise<void> {
    
    // Find the payment record
    const payment = await this.paymentService.findByProviderReference(
      webhookResult.providerReference,
      providerName
    );

    if (!payment) {
      throw new PaymentNotFoundException(
        `Payment not found for ${providerName} reference: ${webhookResult.providerReference}`
      );
    }

    // Update payment status
    await this.paymentService.updateStatus(
      payment.id,
      webhookResult.status,
      {
        providerData: webhookResult.metadata,
        verifiedAt: webhookResult.processedAt
      }
    );

    // Trigger business logic based on status
    if (webhookResult.status === 'completed') {
      await this.handleSuccessfulPayment(payment, webhookResult);
    } else if (webhookResult.status === 'failed') {
      await this.handleFailedPayment(payment, webhookResult);
    }

    // Create audit log
    await this.auditLogService.createLog({
      businessId: payment.businessId,
      userId: null, // System action
      action: 'PAYMENT_WEBHOOK_PROCESSED',
      details: {
        paymentId: payment.id,
        provider: providerName,
        providerReference: webhookResult.providerReference,
        oldStatus: payment.status,
        newStatus: webhookResult.status,
        webhookEventType: webhookResult.eventType
      }
    });
  }

  private async handleSuccessfulPayment(
    payment: Payment, 
    webhookResult: WebhookResult
  ): Promise<void> {
    
    // Apply payment to invoices if applicable
    if (payment.invoiceIds && payment.invoiceIds.length > 0) {
      await this.paymentService.applyToInvoices(
        payment.id,
        payment.invoiceIds,
        payment.amount
      );
    }

    // Update receivables
    await this.receivablesService.updateForPayment(payment);

    // Send confirmation notifications
    await this.notificationService.sendPaymentConfirmation(payment);

    // Create accounting entries
    await this.accountingService.createPaymentEntries(payment);
  }

  private async handleFailedPayment(
    payment: Payment, 
    webhookResult: WebhookResult
  ): Promise<void> {
    
    // Mark payment as failed
    await this.paymentService.markAsFailed(
      payment.id,
      webhookResult.metadata
    );

    // Send failure notifications
    await this.notificationService.sendPaymentFailure(payment);

    // Update related records if needed
    await this.updateRelatedRecordsOnFailure(payment);
  }

  private sanitizeHeaders(headers: any): any {
    const sanitized = { ...headers };
    
    // Remove sensitive headers
    delete sanitized.authorization;
    delete sanitized.cookie;
    delete sanitized['x-api-key'];
    
    return sanitized;
  }

  private sanitizePayload(payload: any): any {
    // Remove or mask sensitive fields
    if (payload.card) {
      payload.card = {
        ...payload.card,
        number: '****-****-****-' + payload.card.number?.slice(-4),
        cvv: '***',
        expiry: '**/**'
      };
    }
    
    return payload;
  }
}
```

### 2. Webhook Controller

```typescript
// src/payment-integration/controllers/webhook.controller.ts
@Controller('webhooks')
export class WebhookController {
  constructor(
    private webhookProcessor: WebhookProcessorService,
    private logger: Logger
  ) {}

  @Post('gcash')
  async handleGCashWebhook(
    @Req() request: Request,
    @Headers() headers: any,
    @Body() payload: any
  ): Promise<{ status: string; webhookId: string }> {
    
    try {
      const result = await this.webhookProcessor.processWebhook(
        'gcash',
        payload,
        headers,
        request.body
      );

      return {
        status: 'success',
        webhookId: result.webhookId
      };

    } catch (error) {
      this.logger.error('GCash webhook processing failed', error.stack);
      
      // Return 400 for client errors, 500 for server errors
      if (error instanceof WebhookVerificationException) {
        throw new BadRequestException(error.message);
      }
      
      throw new InternalServerErrorException('Webhook processing failed');
    }
  }

  @Post('paymaya')
  async handlePayMayaWebhook(
    @Req() request: Request,
    @Headers() headers: any,
    @Body() payload: any
  ): Promise<{ status: string; webhookId: string }> {
    
    try {
      const result = await this.webhookProcessor.processWebhook(
        'paymaya',
        payload,
        headers,
        request.body
      );

      return {
        status: 'success',
        webhookId: result.webhookId
      };

    } catch (error) {
      this.logger.error('PayMaya webhook processing failed', error.stack);
      
      if (error instanceof WebhookVerificationException) {
        throw new BadRequestException(error.message);
      }
      
      throw new InternalServerErrorException('Webhook processing failed');
    }
  }

  @Post('bank-transfer')
  async handleBankTransferWebhook(
    @Req() request: Request,
    @Headers() headers: any,
    @Body() payload: any
  ): Promise<{ status: string; webhookId: string }> {
    
    try {
      const result = await this.webhookProcessor.processWebhook(
        'bank_transfer',
        payload,
        headers,
        request.body
      );

      return {
        status: 'success',
        webhookId: result.webhookId
      };

    } catch (error) {
      this.logger.error('Bank transfer webhook processing failed', error.stack);
      
      if (error instanceof WebhookVerificationException) {
        throw new BadRequestException(error.message);
      }
      
      throw new InternalServerErrorException('Webhook processing failed');
    }
  }
}
```

## Payment Verification & Reconciliation Logic

### 1. Payment Verification Service

```typescript
// src/payment-integration/services/payment-verification.service.ts
@Injectable()
export class PaymentVerificationService {
  constructor(
    private paymentService: PaymentService,
    private providerService: ProviderService,
    private reconciliationService: ReconciliationService
  ) {}

  async verifyPayment(
    paymentId: string,
    businessId: string
  ): Promise<PaymentVerificationResult> {
    
    // Get payment record
    const payment = await this.paymentService.findByIdAndBusiness(
      paymentId,
      businessId
    );

    if (!payment) {
      throw new PaymentNotFoundException('Payment not found');
    }

    // Get provider instance
    const provider = await this.providerService.getProvider(
      payment.provider
    );

    // Verify with provider
    const providerVerification = await provider.verifyPayment(
      payment.providerPaymentId
    );

    // Cross-check with our records
    const verificationResult = this.crossCheckVerification(
      payment,
      providerVerification
    );

    // Update payment status if different
    if (payment.status !== providerVerification.status) {
      await this.paymentService.updateStatus(
        payment.id,
        providerVerification.status,
        {
          verifiedAt: providerVerification.verifiedAt,
          providerVerification: providerVerification
        }
      );

      verificationResult.statusUpdated = true;
    }

    // Log verification
    await this.logVerificationResult(payment, verificationResult);

    return verificationResult;
  }

  private crossCheckVerification(
    payment: Payment,
    providerVerification: PaymentVerification
  ): PaymentVerificationResult {
    
    const discrepancies: string[] = [];
    let isMatch = true;

    // Check amount
    if (payment.amount !== providerVerification.amount) {
      discrepancies.push(
        `Amount mismatch: Our record ${payment.amount}, Provider record ${providerVerification.amount}`
      );
      isMatch = false;
    }

    // Check currency
    if (payment.currency !== providerVerification.currency) {
      discrepancies.push(
        `Currency mismatch: Our record ${payment.currency}, Provider record ${providerVerification.currency}`
      );
      isMatch = false;
    }

    // Check status consistency
    const statusConsistent = this.isStatusConsistent(
      payment.status,
      providerVerification.status
    );

    if (!statusConsistent) {
      discrepancies.push(
        `Status mismatch: Our record ${payment.status}, Provider record ${providerVerification.status}`
      );
    }

    return {
      isMatch,
      discrepancies,
      providerStatus: providerVerification.status,
      ourStatus: payment.status,
      verifiedAt: providerVerification.verifiedAt,
      statusUpdated: false
    };
  }

  private isStatusConsistent(ourStatus: string, providerStatus: string): boolean {
    // Some status transitions are expected (e.g., pending -> processing)
    const allowedTransitions = {
      'pending': ['processing', 'completed', 'failed', 'expired'],
      'processing': ['completed', 'failed'],
      'completed': ['refunded'],
      'failed': [],
      'expired': [],
      'refunded': []
    };

    return ourStatus === providerStatus || 
           allowedTransitions[ourStatus]?.includes(providerStatus) ||
           false;
  }
}
```

### 2. Reconciliation Service

```typescript
// src/payment-integration/services/reconciliation.service.ts
@Injectable()
export class ReconciliationService {
  constructor(
    private paymentService: PaymentService,
    private transactionService: TransactionService,
    private bankService: BankService
  ) {}

  async reconcilePayments(
    businessId: string,
    periodStart: Date,
    periodEnd: Date
  ): Promise<ReconciliationReport> {
    
    // Get all payments in the period
    const payments = await this.paymentService.findByDateRange(
      businessId,
      periodStart,
      periodEnd
    );

    // Group by provider
    const providerGroups = this.groupByProvider(payments);

    // Reconcile each provider
    const reconciliationResults = {};
    
    for (const [provider, providerPayments] of Object.entries(providerGroups)) {
      reconciliationResults[provider] = await this.reconcileProvider(
        provider,
        providerPayments
      );
    }

    // Generate reconciliation report
    const report = this.generateReconciliationReport(
      reconciliationResults,
      periodStart,
      periodEnd
    );

    // Save reconciliation report
    await this.saveReconciliationReport(businessId, report);

    return report;
  }

  private async reconcileProvider(
    provider: string,
    payments: Payment[]
  ): Promise<ProviderReconciliationResult> {
    
    const provider = await this.getProviderInstance(provider);
    
    // Get provider statement for the period
    const providerStatement = await this.getProviderStatement(
      provider,
      payments[0].businessId,
      Math.min(...payments.map(p => p.createdAt)),
      Math.max(...payments.map(p => p.createdAt))
    );

    // Match payments with provider statement
    const matchingResults = await this.matchPaymentsWithStatement(
      payments,
      providerStatement
    );

    // Identify discrepancies
    const discrepancies = this.identifyDiscrepancies(matchingResults);

    // Calculate totals
    const totals = this.calculateTotals(payments, providerStatement);

    return {
      provider,
      totalPayments: payments.length,
      matchedPayments: matchingResults.matched.length,
      unmatchedPayments: matchingResults.unmatched.length,
      discrepancies,
      totals,
      matched: matchingResults.matched,
      unmatched: matchingResults.unmatched
    };
  }

  private async matchPaymentsWithStatement(
    payments: Payment[],
    statement: ProviderStatement
  ): Promise<{ matched: MatchedPayment[], unmatched: Payment[] }> {
    
    const matched: MatchedPayment[] = [];
    const unmatched: Payment[] = [];

    for (const payment of payments) {
      const statementEntry = statement.entries.find(
        entry => entry.providerTransactionId === payment.providerPaymentId ||
                entry.amount === payment.amount &&
                this.dateMatches(entry.date, payment.createdAt)
      );

      if (statementEntry) {
        matched.push({
          payment,
          statementEntry,
          status: this.determineMatchStatus(payment, statementEntry)
        });
      } else {
        unmatched.push(payment);
      }
    }

    return { matched, unmatched };
  }

  private identifyDiscrepancies(matchedPayments: MatchedPayment[]): Discrepancy[] {
    const discrepancies: Discrepancy[] = [];

    for (const { payment, statementEntry } of matchedPayments) {
      const issues: string[] = [];

      // Amount discrepancy
      if (payment.amount !== statementEntry.amount) {
        issues.push(`Amount mismatch: ${payment.amount} vs ${statementEntry.amount}`);
      }

      // Date discrepancy (more than 24 hours)
      const timeDiff = Math.abs(
        payment.createdAt.getTime() - statementEntry.date.getTime()
      );
      if (timeDiff > 24 * 60 * 60 * 1000) {
        issues.push(`Date discrepancy: ${payment.createdAt} vs ${statementEntry.date}`);
      }

      // Fee discrepancy
      if (payment.fees !== statementEntry.fees) {
        issues.push(`Fee discrepancy: ${payment.fees} vs ${statementEntry.fees}`);
      }

      if (issues.length > 0) {
        discrepancies.push({
          paymentId: payment.id,
          providerTransactionId: payment.providerPaymentId,
          issues,
          severity: issues.length > 2 ? 'high' : 'medium'
        });
      }
    }

    return discrepancies;
  }
}
```

## Secure Token Storage

### 1. Credential Management Service

```typescript
// src/payment-integration/services/credential-manager.service.ts
@Injectable()
export class CredentialManagerService {
  constructor(
    @InjectRepository(PaymentCredentials)
    private credentialsRepository: Repository<PaymentCredentials>,
    private cryptoService: CryptoService,
    private configService: ConfigService
  ) {}

  async storeProviderCredentials(
    businessId: string,
    provider: string,
    credentials: RawProviderCredentials
  ): Promise<void> {
    
    // Encrypt sensitive credentials
    const encryptedCredentials = await this.encryptCredentials(
      credentials,
      provider
    );

    // Store in database
    const paymentCredentials = this.credentialsRepository.create({
      businessId,
      provider,
      encryptedData: encryptedCredentials.encryptedData,
      encryptionKeyId: encryptedCredentials.keyId,
      isActive: true,
      expiresAt: credentials.expiresAt,
      metadata: credentials.metadata
    });

    await this.credentialsRepository.save(paymentCredentials);

    // Log credential storage
    await this.logCredentialOperation(
      businessId,
      'STORE_CREDENTIALS',
      provider,
      'Credentials stored successfully'
    );
  }

  async retrieveProviderCredentials(
    businessId: string,
    provider: string
  ): Promise<PaymentCredentials> {
    
    const credentials = await this.credentialsRepository.findOne({
      where: {
        businessId,
        provider,
        isActive: true
      }
    });

    if (!credentials) {
      throw new CredentialNotFoundException(
        `No active credentials found for ${provider}`
      );
    }

    // Check expiration
    if (credentials.expiresAt && credentials.expiresAt < new Date()) {
      throw new CredentialExpiredException(
        `Credentials for ${provider} have expired`
      );
    }

    // Decrypt credentials
    const decryptedCredentials = await this.decryptCredentials(
      credentials,
      provider
    );

    return {
      businessId: credentials.businessId,
      provider: credentials.provider,
      clientId: decryptedCredentials.clientId,
      clientSecret: decryptedCredentials.clientSecret,
      webhooksSecret: decryptedCredentials.webhooksSecret,
      publicKey: decryptedCredentials.publicKey,
      privateKey: decryptedCredentials.privateKey,
      isActive: credentials.isActive,
      expiresAt: credentials.expiresAt
    };
  }

  private async encryptCredentials(
    credentials: RawProviderCredentials,
    provider: string
  ): Promise<EncryptedCredentials> {
    
    const sensitiveFields = this.getSensitiveFields(provider);
    const dataToEncrypt: Record<string, any> = {};
    
    for (const field of sensitiveFields) {
      if (credentials[field]) {
        dataToEncrypt[field] = credentials[field];
      }
    }

    const encryptionResult = await this.cryptoService.encrypt(
      JSON.stringify(dataToEncrypt)
    );

    return {
      encryptedData: encryptionResult.encryptedData,
      keyId: encryptionResult.keyId,
      algorithm: encryptionResult.algorithm
    };
  }

  private async decryptCredentials(
    storedCredentials: PaymentCredentialsEntity,
    provider: string
  ): Promise<any> {
    
    const decryptedData = await this.cryptoService.decrypt(
      storedCredentials.encryptedData,
      storedCredentials.encryptionKeyId
    );

    const credentials = JSON.parse(decryptedData);

    // Add non-sensitive fields from metadata
    if (storedCredentials.metadata) {
      Object.assign(credentials, storedCredentials.metadata);
    }

    return credentials;
  }

  private getSensitiveFields(provider: string): string[] {
    const fieldMap = {
      'gcash': ['clientSecret', 'webhooksSecret'],
      'paymaya': ['secretKey', 'webhooksSecret'],
      'bank_transfer': ['apiKey', 'webhookSecret']
    };

    return fieldMap[provider] || ['apiKey', 'secretKey'];
  }
}
```

### 2. Token Rotation Service

```typescript
// src/payment-integration/services/token-rotation.service.ts
@Injectable()
export class TokenRotationService {
  constructor(
    private credentialManager: CredentialManagerService,
    private providerService: ProviderService,
    private logger: Logger
  ) {}

  @Cron('0 0 */12 * * *') // Every 12 hours
  async rotateExpiringTokens(): Promise<void> {
    const expiringCredentials = await this.getExpiringCredentials();

    for (const credential of expiringCredentials) {
      try {
        await this.rotateCredential(credential);
      } catch (error) {
        this.logger.error(
          `Failed to rotate credentials for ${credential.provider}`,
          error.stack
        );
      }
    }
  }

  private async rotateCredential(credential: any): Promise<void> {
    // Get provider instance
    const provider = await this.providerService.getProvider(
      credential.provider
    );

    // Generate new credentials (if API supports it)
    try {
      const newCredentials = await provider.refreshCredentials(credential);
      
      // Store new credentials
      await this.credentialManager.storeProviderCredentials(
        credential.businessId,
        credential.provider,
        newCredentials
      );

      // Deactivate old credentials
      await this.deactivateOldCredentials(credential.id);

      this.logger.log(
        `Successfully rotated credentials for ${credential.provider}`,
        { businessId: credential.businessId }
      );

    } catch (error) {
      // If automatic rotation fails, schedule manual intervention
      await this.scheduleCredentialRenewal(credential);
      
      throw error;
    }
  }

  private async getExpiringCredentials(): Promise<any[]> {
    // Return credentials expiring within next 24 hours
    const expiryThreshold = new Date();
    expiryThreshold.setHours(expiryThreshold.getHours() + 24);

    // Implementation would query database for credentials expiring soon
    // This is a placeholder
    return [];
  }
}
```

## Idempotency Handling

### 1. Idempotency Service

```typescript
// src/payment-integration/services/idempotency.service.ts
@Injectable()
export class IdempotencyService {
  constructor(
    @InjectRepository(IdempotencyKey)
    private idempotencyRepository: Repository<IdempotencyKey>,
    private redisService: RedisService
  ) {}

  async checkOrCreateIdempotencyKey(
    key: string,
    operation: string,
    businessId: string
  ): Promise<IdempotencyResult> {
    
    // Check Redis first for performance
    const cachedResult = await this.redisService.get(`idempotency:${key}`);
    if (cachedResult) {
      return JSON.parse(cachedResult);
    }

    // Check database
    const existingKey = await this.idempotencyRepository.findOne({
      where: { key, businessId }
    });

    if (existingKey) {
      const result = {
        isDuplicate: true,
        originalResponse: existingKey.response,
        originalOperation: existingKey.operation,
        createdAt: existingKey.createdAt
      };

      // Cache the result
      await this.redisService.setex(
        `idempotency:${key}`,
        3600, // 1 hour TTL
        JSON.stringify(result)
      );

      return result;
    }

    // Create new idempotency key
    const newKey = this.idempotencyRepository.create({
      key,
      operation,
      businessId,
      status: 'processing'
    });

    await this.idempotencyRepository.save(newKey);

    return {
      isDuplicate: false,
      id: newKey.id
    };
  }

  async completeIdempotencyKey(
    key: string,
    response: any,
    status: 'success' | 'failed'
  ): Promise<void> {
    
    await this.idempotencyRepository.update(
      { key },
      {
        response: JSON.stringify(response),
        status,
        completedAt: new Date()
      }
    );

    // Update cache
    await this.redisService.setex(
      `idempotency:${key}`,
      3600,
      JSON.stringify({
        isDuplicate: true,
        originalResponse: response,
        status,
        completedAt: new Date()
      })
    );
  }

  async cleanupExpiredKeys(): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 30); // 30 days ago

    await this.idempotencyRepository.delete({
      completedAt: LessThan(cutoffDate)
    });
  }
}

// Idempotency middleware
@Injectable()
export class IdempotencyMiddleware implements NestMiddleware {
  constructor(
    private idempotencyService: IdempotencyService,
    private reflector: Reflector
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const isIdempotent = this.reflector.get('idempotent', req.route?.handler);
    
    if (!isIdempotent) {
      return next();
    }

    const idempotencyKey = req.headers['x-idempotency-key'] as string;
    const businessId = req.headers['x-business-id'] as string;
    const operation = `${req.method}:${req.route?.path}`;

    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency key required for this operation');
    }

    try {
      const result = await this.idempotencyService.checkOrCreateIdempotencyKey(
        idempotencyKey,
        operation,
        businessId
      );

      if (result.isDuplicate) {
        // Return original response
        res.status(200).json(JSON.parse(result.originalResponse));
        return;
      }

      // Store the idempotency key for later completion
      req.idempotencyKey = idempotencyKey;
      next();

    } catch (error) {
      next(error);
    }
  }
}
```

## Security Considerations

### 1. API Security

```typescript
// src/payment-integration/guards/payment-api.guard.ts
@Injectable()
export class PaymentApiGuard implements CanActivate {
  constructor(
    private rateLimitService: RateLimitService,
    private ipWhitelistService: IPWhitelistService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const clientIp = request.ip;
    const endpoint = request.route?.path;

    // Rate limiting
    const isAllowed = await this.rateLimitService.checkRateLimit(
      clientIp,
      endpoint
    );

    if (!isAllowed) {
      throw new ThrottlerException('Rate limit exceeded');
    }

    // IP whitelist for webhooks
    if (this.isWebhookEndpoint(endpoint)) {
      const isWhitelisted = await this.ipWhitelistService.isIPWhitelisted(
        clientIp,
        'payment_providers'
      );

      if (!isWhitelisted) {
        throw new ForbiddenException('IP not whitelisted for webhook access');
      }
    }

    return true;
  }

  private isWebhookEndpoint(endpoint: string): boolean {
    return endpoint?.includes('/webhooks/') || false;
  }
}
```

### 2. Data Encryption

```typescript
// src/payment-integration/services/crypto.service.ts
@Injectable()
export class CryptoService {
  constructor(
    @InjectRepository(EncryptionKey)
    private encryptionKeyRepository: Repository<EncryptionKey>
  ) {}

  async encrypt(data: string): Promise<EncryptionResult> {
    const keyId = await this.getCurrentKeyId();
    const key = await this.getEncryptionKey(keyId);
    
    const cipher = createCipher('aes-256-gcm', key);
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encryptedData: encrypted,
      authTag: authTag.toString('hex'),
      keyId,
      algorithm: 'aes-256-gcm'
    };
  }

  async decrypt(
    encryptedData: string, 
    keyId: string, 
    authTag?: string
  ): Promise<string> {
    const key = await this.getEncryptionKey(keyId);
    
    const decipher = createDecipher('aes-256-gcm', key);
    
    if (authTag) {
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    }
    
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  async generateHmacSHA256(data: string, secret: string): Promise<string> {
    return createHmac('sha256', secret).update(data).digest('hex');
  }

  private async getCurrentKeyId(): Promise<string> {
    // Implementation to get current active encryption key ID
    return 'current_key_id';
  }

  private async getEncryptionKey(keyId: string): Promise<string> {
    // Implementation to retrieve encryption key from secure storage
    return 'encryption_key_value';
  }
}
```

This comprehensive payment integration architecture provides a secure, scalable, and maintainable foundation for handling multiple Philippine payment providers with proper webhook processing, verification, reconciliation, and security measures.