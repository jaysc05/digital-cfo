# Audit Logging & Financial Data Protection System

## System Overview

The audit logging and data protection system ensures comprehensive tracking of all financial record changes while maintaining data security through encryption and secure backup strategies. This system provides forensic-level accountability required for financial compliance and regulatory requirements.

## Audit Table Schema

### Core Audit Tables

```sql
-- Main audit log table for all financial record changes
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    session_id VARCHAR(255),
    
    -- Record identification
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    record_type VARCHAR(100), -- Human-readable type name
    
    -- Change details
    operation VARCHAR(20) NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE', 'VIEW', 'EXPORT', 'LOGIN', 'LOGOUT')),
    operation_type VARCHAR(50) NOT NULL, -- 'financial_record', 'user_management', 'settings', 'integration'
    
    -- Before/After values (JSONB for flexibility)
    old_values JSONB,
    new_values JSONB,
    changed_fields JSONB, -- Array of field names that changed
    
    -- Change context
    ip_address INET,
    user_agent TEXT,
    request_id VARCHAR(255),
    endpoint VARCHAR(500),
    http_method VARCHAR(10),
    response_status INTEGER,
    
    -- Timestamp
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    timezone VARCHAR(50) DEFAULT 'Asia/Manila',
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    tags JSONB DEFAULT '[]',
    
    -- Integrity
    checksum VARCHAR(64),
    is_reconciled BOOLEAN DEFAULT false,
    reconciled_at TIMESTAMP WITH TIME ZONE,
    reconciled_by UUID REFERENCES users(id),
    
    -- Constraints
    CONSTRAINT audit_logs_business_record UNIQUE (business_id, table_name, record_id, timestamp, operation)
);

-- Indexes for audit log performance
CREATE INDEX idx_audit_logs_business_timestamp ON audit_logs(business_id, timestamp DESC);
CREATE INDEX idx_audit_logs_user_timestamp ON audit_logs(user_id, timestamp DESC);
CREATE INDEX idx_audit_logs_table_record ON audit_logs(table_name, record_id);
CREATE INDEX idx_audit_logs_operation ON audit_logs(operation, timestamp DESC);
CREATE INDEX idx_audit_logs_business_operation ON audit_logs(business_id, operation, timestamp DESC);
CREATE INDEX idx_audit_logs_checksum ON audit_logs(checksum) WHERE checksum IS NOT NULL;

-- Financial-specific audit trail
CREATE TABLE financial_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    audit_log_id UUID NOT NULL REFERENCES audit_logs(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    
    -- Financial specifics
    transaction_id UUID,
    transaction_number VARCHAR(50),
    amount_before DECIMAL(20,2),
    amount_after DECIMAL(20,2),
    amount_change DECIMAL(20,2),
    
    -- Account affected
    account_id UUID,
    account_code VARCHAR(20),
    account_name VARCHAR(255),
    
    -- Approval chain
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    approval_level INTEGER DEFAULT 0,
    requires_approval BOOLEAN DEFAULT false,
    
    -- Reversal tracking
    is_reversal BOOLEAN DEFAULT false,
    original_audit_id UUID REFERENCES financial_audit_logs(id),
    reversal_reason TEXT,
    
    -- Tax implications
    tax_impact JSONB, -- VAT, withholding tax changes
    
    -- Compliance
    bir_compliant BOOLEAN DEFAULT true,
    form_reference VARCHAR(50),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_financial_audit_transaction ON financial_audit_logs(transaction_id);
CREATE INDEX idx_financial_audit_amount ON financial_audit_logs(amount_change);
CREATE INDEX idx_financial_audit_approval ON financial_audit_logs(approved_by, approved_at);

-- User activity audit
CREATE TABLE user_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Activity details
    activity_type VARCHAR(50) NOT NULL, -- 'login', 'logout', 'password_change', 'settings_change', 'data_export'
    activity_subtype VARCHAR(100),
    description TEXT,
    
    -- Context
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    location_info JSONB,
    
    -- Authentication
    authentication_method VARCHAR(50), -- 'password', 'oauth', '2fa', 'session'
    mfa_used BOOLEAN DEFAULT false,
    login_successful BOOLEAN,
    failure_reason VARCHAR(255),
    
    -- Session
    session_id VARCHAR(255),
    session_expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Timestamp
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Risk assessment
    risk_score INTEGER, -- 0-100
    risk_factors JSONB DEFAULT '[]'
);

CREATE INDEX idx_user_activity_user_time ON user_activity_logs(user_id, timestamp DESC);
CREATE INDEX idx_user_activity_business_time ON user_activity_logs(business_id, timestamp DESC);
CREATE INDEX idx_user_activity_risk ON user_activity_logs(risk_score) WHERE risk_score > 70;

-- Data access logs (for GDPR compliance)
CREATE TABLE data_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Access details
    data_type VARCHAR(100) NOT NULL, -- 'customer_data', 'financial_records', 'tax_info'
    record_id UUID,
    access_type VARCHAR(50) NOT NULL, -- 'read', 'export', 'delete', 'anonymize'
    
    -- Purpose (for data processing compliance)
    purpose VARCHAR(255),
    legal_basis VARCHAR(100),
    
    -- Data affected
    fields_accessed JSONB,
    fields_masked JSONB,
    
    -- Context
    ip_address INET,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Consent tracking
    consent_obtained BOOLEAN DEFAULT false,
    consent_id UUID
);

CREATE INDEX idx_data_access_business_time ON data_access_logs(business_id, timestamp DESC);
CREATE INDEX idx_data_access_record ON data_access_logs(data_type, record_id);

-- Sensitive field tracking
CREATE TABLE sensitive_field_access (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    audit_log_id UUID NOT NULL REFERENCES audit_logs(id) ON DELETE CASCADE,
    field_name VARCHAR(100) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    
    -- Access details
    access_type VARCHAR(20) NOT NULL, -- 'read', 'update', 'export'
    masked_value TEXT, -- Encrypted or masked value
    is_encrypted BOOLEAN DEFAULT true,
    
    -- Compliance
    data_classification VARCHAR(50), -- 'pii', 'financial', 'tax', 'credentials'
    access_justification TEXT,
    
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sensitive_field_record ON sensitive_field_access(table_name, record_id);
CREATE INDEX idx_sensitive_field_classification ON sensitive_field_access(data_classification);

-- Audit log archive (for retention)
CREATE TABLE audit_logs_archive (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    
    -- Archive metadata
    archive_date DATE NOT NULL,
    records_archived INTEGER NOT NULL,
    archive_file VARCHAR(500),
    archive_checksum VARCHAR(64),
    
    -- Compression
    compression_algorithm VARCHAR(20) DEFAULT 'gzip',
    compressed_size BIGINT,
    original_size BIGINT,
    
    -- Retention
    retention_until DATE,
    is_sealed BOOLEAN DEFAULT false,
    sealed_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(business_id, archive_date)
);
```

## Middleware Logic

### 1. Audit Logging Decorator

```typescript
// src/common/decorators/audit.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const AUDIT_KEY = 'audit';
export const AUDIT_OPERATION_KEY = 'auditOperation';

export interface AuditOptions {
  tableName: string;
  recordIdField?: string;
  includeFields?: string[];      // Fields to include in audit
  excludeFields?: string[];     // Fields to exclude from audit
  sensitiveFields?: string[];    // Fields to encrypt
  operationType: 'financial_record' | 'user_management' | 'settings' | 'integration';
  trackAmount?: boolean;         // Track monetary changes
  requiresApproval?: boolean;   // Requires approval chain
}

export const Audit = (options: AuditOptions) => {
  return SetMetadata(AUDIT_KEY, options);
};

export const AuditOperation = (operation: string) => {
  return SetMetadata(AUDIT_OPERATION_KEY, operation);
};
```

### 2. Audit Interceptor

```typescript
// src/common/interceptors/audit.interceptor.ts
import { 
  Injectable, 
  NestInterceptor, 
  ExecutionContext, 
  CallHandler,
  Logger 
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, map } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { AuditLogService } from '@/audit/services/audit-log.service';
import { CryptoService } from '@/security/services/crypto.service';
import { AUDIT_KEY, AuditOptions } from '@/common/decorators/audit.decorator';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private reflector: Reflector,
    private auditLogService: AuditLogService,
    private cryptoService: CryptoService
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const auditOptions = this.reflector.get<AuditOptions>(AUDIT_KEY, context.getHandler());
    
    if (!auditOptions) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: async (data) => {
          await this.logAudit(
            context,
            auditOptions,
            request,
            response,
            data,
            'success'
          );
        },
        error: async (error) => {
          await this.logAudit(
            context,
            auditOptions,
            request,
            response,
            { error: error.message },
            'error'
          );
        }
      }),
      map(response => {
        // Add audit metadata to response if needed
        return response;
      })
    );
  }

  private async logAudit(
    context: ExecutionContext,
    options: AuditOptions,
    request: any,
    response: any,
    data: any,
    status: 'success' | 'error'
  ): Promise<void> {
    try {
      const user = request.user;
      const businessId = request.headers['x-business-id'];
      const operation = request.method;
      const endpoint = request.route?.path;

      // Determine record ID
      const recordId = options.recordIdField 
        ? request.body[options.recordIdField] || request.params[options.recordIdField]
        : request.params.id;

      // Prepare old and new values
      const oldValues = request.method === 'POST' ? null : request.body;
      const newValues = request.method === 'DELETE' ? null : data;

      // Identify changed fields
      const changedFields = this.getChangedFields(oldValues, newValues, options);

      // Calculate amount change if financial tracking
      let amountChange = null;
      if (options.trackAmount && (oldValues || newValues)) {
        amountChange = this.calculateAmountChange(oldValues, newValues);
      }

      // Encrypt sensitive fields
      const maskedOldValues = await this.maskSensitiveFields(oldValues, options);
      const maskedNewValues = await this.maskSensitiveFields(newValues, options);

      // Create audit log entry
      await this.auditLogService.createLog({
        businessId,
        userId: user?.userId,
        sessionId: request.headers['x-session-id'],
        
        tableName: options.tableName,
        recordId,
        recordType: options.tableName,
        
        operation: this.mapHttpMethodToOperation(request.method),
        operationType: options.operationType,
        
        oldValues: maskedOldValues,
        newValues: maskedNewValues,
        changedFields,
        
        ipAddress: request.ip || request.connection?.remoteAddress,
        userAgent: request.headers['user-agent'],
        requestId: request.headers['x-request-id'],
        endpoint,
        httpMethod: request.method,
        responseStatus: response.statusCode,
        
        metadata: {
          status,
          processingTime: Date.now() - new Date(request.headers['x-request-timestamp'] || Date.now()).getTime(),
          requestBody: this.sanitizeRequestBody(request.body)
        }
      });

      // Create financial audit log if applicable
      if (options.trackAmount && amountChange) {
        await this.auditLogService.createFinancialAuditLog({
          businessId,
          transactionId: recordId,
          amountBefore: oldValues?.amount,
          amountAfter: newValues?.amount,
          amountChange,
          accountId: newValues?.accountId,
          requiresApproval: options.requiresApproval || false
        });
      }

    } catch (error) {
      this.logger.error('Failed to create audit log', error.stack);
      // Don't throw - audit failure shouldn't break the application
    }
  }

  private mapHttpMethodToOperation(method: string): string {
    const methodMap = {
      'POST': 'INSERT',
      'PATCH': 'UPDATE',
      'PUT': 'UPDATE',
      'DELETE': 'DELETE',
      'GET': 'VIEW'
    };
    return methodMap[method] || 'VIEW';
  }

  private getChangedFields(oldValues: any, newValues: any, options: AuditOptions): string[] {
    if (!oldValues || !newValues) {
      return Object.keys(newValues || oldValues || {});
    }

    const changedFields: string[] = [];
    const allFields = new Set([...Object.keys(oldValues), ...Object.keys(newValues)]);

    for (const field of allFields) {
      // Skip excluded fields
      if (options.excludeFields?.includes(field)) {
        continue;
      }

      // Check if value changed
      if (oldValues[field] !== newValues[field]) {
        changedFields.push(field);
      }
    }

    return changedFields;
  }

  private calculateAmountChange(oldValues: any, newValues: any): number {
    const oldAmount = parseFloat(oldValues?.amount || 0);
    const newAmount = parseFloat(newValues?.amount || 0);
    return newAmount - oldAmount;
  }

  private async maskSensitiveFields(values: any, options: AuditOptions): Promise<any> {
    if (!values || !options.sensitiveFields) {
      return values;
    }

    const masked = { ...values };
    
    for (const field of options.sensitiveFields) {
      if (masked[field]) {
        // Encrypt sensitive field value
        masked[field] = await this.cryptoService.encrypt(String(masked[field]));
        masked[`${field}_encrypted`] = true;
      }
    }

    return masked;
  }

  private sanitizeRequestBody(body: any): any {
    const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'authorization'];
    const sanitized = { ...body };

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }
}
```

### 3. Audit Service Implementation

```typescript
// src/audit/services/audit-log.service.ts
@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLog)
    private auditLogRepository: Repository<AuditLog>,
    @InjectRepository(FinancialAuditLog)
    private financialAuditRepository: Repository<FinancialAuditLog>,
    @InjectRepository(UserActivityLog)
    private userActivityRepository: Repository<UserActivityLog>,
    private cryptoService: CryptoService,
    private logger: Logger
  ) {}

  async createLog(data: CreateAuditLogDto): Promise<AuditLog> {
    // Generate checksum for integrity
    const checksum = await this.generateChecksum(data);

    const auditLog = this.auditLogRepository.create({
      ...data,
      checksum,
      timestamp: new Date()
    });

    return this.auditLogRepository.save(auditLog);
  }

  async createFinancialAuditLog(data: CreateFinancialAuditDto): Promise<FinancialAuditLog> {
    const financialAudit = this.financialAuditRepository.create({
      ...data,
      createdAt: new Date()
    });

    return this.financialAuditRepository.save(financialAudit);
  }

  async logUserActivity(data: CreateUserActivityDto): Promise<UserActivityLog> {
    // Calculate risk score
    const riskScore = this.calculateRiskScore(data);

    const activityLog = this.userActivityRepository.create({
      ...data,
      riskScore,
      timestamp: new Date()
    });

    return this.userActivityRepository.save(activityLog);
  }

  async getAuditTrail(
    businessId: string,
    options: AuditTrailQueryDto
  ): Promise<{ data: AuditLog[]; total: number }> {
    const query = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.business_id = :businessId', { businessId });

    if (options.tableName) {
      query.andWhere('audit.table_name = :tableName', { tableName: options.tableName });
    }

    if (options.recordId) {
      query.andWhere('audit.record_id = :recordId', { recordId: options.recordId });
    }

    if (options.operation) {
      query.andWhere('audit.operation = :operation', { operation: options.operation });
    }

    if (options.startDate) {
      query.andWhere('audit.timestamp >= :startDate', { startDate: options.startDate });
    }

    if (options.endDate) {
      query.andWhere('audit.timestamp <= :endDate', { endDate: options.endDate });
    }

    if (options.userId) {
      query.andWhere('audit.user_id = :userId', { userId: options.userId });
    }

    const total = await query.getCount();

    const data = await query
      .orderBy('audit.timestamp', 'DESC')
      .skip(options.skip || 0)
      .take(options.take || 50)
      .getMany();

    return { data, total };
  }

  async getFinancialAuditTrail(
    businessId: string,
    transactionId: string
  ): Promise<FinancialAuditLog[]> {
    return this.financialAuditRepository.find({
      where: {
        businessId,
        transactionId
      },
      order: { createdAt: 'ASC' }
    });
  }

  private async generateChecksum(data: any): Promise<string> {
    const content = JSON.stringify({
      businessId: data.businessId,
      tableName: data.tableName,
      recordId: data.recordId,
      operation: data.operation,
      oldValues: data.oldValues,
      newValues: data.newValues,
      timestamp: new Date().toISOString()
    });

    return createHash('sha256').update(content).digest('hex');
  }

  private calculateRiskScore(data: CreateUserActivityDto): number {
    let score = 0;

    // Failed login attempts increase risk
    if (data.login_successful === false) {
      score += 30;
    }

    // New device increases risk
    if (data.device_info?.isNewDevice) {
      score += 20;
    }

    // Different location increases risk
    if (data.location_info?.isDifferentFromUsual) {
      score += 25;
    }

    // Export operations have higher risk
    if (data.activity_type === 'data_export') {
      score += 15;
    }

    // Multiple failed attempts
    if (data.failure_reason?.includes('multiple')) {
      score += 20;
    }

    return Math.min(score, 100);
  }

  // Verify audit log integrity
  async verifyLogIntegrity(auditLogId: string): Promise<boolean> {
    const auditLog = await this.auditLogRepository.findOne({
      where: { id: auditLogId }
    });

    if (!auditLog || !auditLog.checksum) {
      return false;
    }

    const calculatedChecksum = await this.generateChecksum({
      businessId: auditLog.businessId,
      tableName: auditLog.tableName,
      recordId: auditLog.recordId,
      operation: auditLog.operation,
      oldValues: auditLog.oldValues,
      newValues: auditLog.newValues,
      timestamp: auditLog.timestamp
    });

    return auditLog.checksum === calculatedChecksum;
  }
}
```

### 4. Usage in Controllers

```typescript
// Example usage in Transaction Controller
@Controller('transactions')
@UseGuards(JwtAuthGuard, BusinessContextGuard)
export class TransactionsController {
  
  @Post()
  @UseInterceptors(AuditInterceptor)
  @Audit({
    tableName: 'transactions',
    recordIdField: 'id',
    operationType: 'financial_record',
    trackAmount: true,
    sensitiveFields: ['amount', 'bank_account_number'],
    requiresApproval: true
  })
  async createTransaction(@Body() createDto: CreateTransactionDto) {
    return this.transactionService.create(createDto);
  }

  @Patch(':id')
  @UseInterceptors(AuditInterceptor)
  @Audit({
    tableName: 'transactions',
    recordIdField: 'id',
    operationType: 'financial_record',
    trackAmount: true,
    sensitiveFields: ['amount']
  })
  async updateTransaction(
    @Param('id') id: string,
    @Body() updateDto: UpdateTransactionDto
  ) {
    return this.transactionService.update(id, updateDto);
  }

  @Delete(':id')
  @UseInterceptors(AuditInterceptor)
  @Audit({
    tableName: 'transactions',
    recordIdField: 'id',
    operationType: 'financial_record',
    trackAmount: true
  })
  async deleteTransaction(@Param('id') id: string) {
    return this.transactionService.delete(id);
  }

  @Get(':id/audit-trail')
  async getTransactionAuditTrail(
    @Param('id') id: string,
    @Query() query: AuditTrailQueryDto
  ) {
    return this.auditLogService.getFinancialAuditTrail(
      query.businessId,
      id
    );
  }
}
```

## Data Encryption Approach

### 1. Encryption Key Management

```typescript
// src/security/services/encryption-key.service.ts
@Injectable()
export class EncryptionKeyService {
  constructor(
    @InjectRepository(EncryptionKey)
    private keyRepository: Repository<EncryptionKey>,
    private configService: ConfigService
  ) {}

  async getCurrentKey(): Promise<EncryptionKey> {
    const key = await this.keyRepository.findOne({
      where: { status: 'active' },
      order: { version: 'DESC' }
    });

    if (!key) {
      throw new EncryptionKeyException('No active encryption key found');
    }

    return key;
  }

  async rotateKey(): Promise<EncryptionKey> {
    const currentKey = await this.getCurrentKey();
    
    // Generate new key
    const newKey = crypto.randomBytes(32).toString('hex');
    const keyId = `key_${Date.now()}`;
    
    // Encrypt the new key with master key
    const masterKey = this.configService.get('MASTER_ENCRYPTION_KEY');
    const encryptedKey = this.encryptWithMasterKey(newKey, masterKey);
    
    // Store new key
    const storedKey = this.keyRepository.create({
      keyId,
      encryptedKey,
      version: currentKey.version + 1,
      status: 'active',
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      createdBy: 'system',
      algorithm: 'AES-256-GCM'
    });

    await this.keyRepository.save(storedKey);
    
    // Deactivate old key after grace period
    await this.scheduleKeyRotation(currentKey.id, storedKey.id);

    return storedKey;
  }

  private encryptWithMasterKey(data: string, masterKey: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(masterKey, 'hex'), iv);
    
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }

  private async scheduleKeyRotation(oldKeyId: string, newKeyId: string): Promise<void> {
    // Schedule old key deactivation after 24 hours (grace period)
    setTimeout(async () => {
      await this.keyRepository.update(oldKeyId, {
        status: 'deactivated',
        deactivatedAt: new Date()
      });
    }, 24 * 60 * 60 * 1000);
  }
}
```

### 2. Field-Level Encryption Service

```typescript
// src/security/services/field-encryption.service.ts
@Injectable()
export class FieldEncryptionService {
  constructor(
    private keyService: EncryptionKeyService,
    private logger: Logger
  ) {}

  async encryptField(value: string, fieldName: string): Promise<EncryptedField> {
    try {
      const key = await this.keyService.getCurrentKey();
      const decryptedKey = await this.decryptKeyMaterial(key);
      
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(decryptedKey, 'hex'), iv);
      
      let encrypted = cipher.update(value, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();
      
      return {
        encryptedValue: encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        keyId: key.keyId,
        algorithm: 'AES-256-GCM',
        encryptedAt: new Date()
      };
    } catch (error) {
      this.logger.error(`Failed to encrypt field ${fieldName}`, error.stack);
      throw new EncryptionException(`Field encryption failed for ${fieldName}`);
    }
  }

  async decryptField(encryptedData: EncryptedField): Promise<string> {
    try {
      const key = await this.keyService.getKeyById(encryptedData.keyId);
      const decryptedKey = await this.decryptKeyMaterial(key);
      
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        Buffer.from(decryptedKey, 'hex'),
        Buffer.from(encryptedData.iv, 'hex')
      );
      
      decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
      
      let decrypted = decipher.update(encryptedData.encryptedValue, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      this.logger.error('Failed to decrypt field', error.stack);
      throw new DecryptionException('Field decryption failed');
    }
  }

  // Encrypt before storage (TypeORM subscriber)
  beforeInsert(value: any): any {
    const sensitiveFields = this.getSensitiveFieldsForTable(value.constructor?.name);
    
    for (const field of sensitiveFields) {
      if (value[field]) {
        const encrypted = await this.encryptField(String(value[field]), field);
        value[field] = JSON.stringify(encrypted);
      }
    }
    
    return value;
  }

  // Decrypt after retrieval
  afterLoad(value: any): any {
    const sensitiveFields = this.getSensitiveFieldsForTable(value.constructor?.name);
    
    for (const field of sensitiveFields) {
      if (value[field]) {
        try {
          const encryptedData = JSON.parse(value[field]);
          value[field] = await this.decryptField(encryptedData);
          value[`${field}_decrypted`] = true;
        } catch {
          // Not encrypted, return as-is
        }
      }
    }
    
    return value;
  }

  private getSensitiveFieldsForTable(tableName: string): string[] {
    const sensitiveFieldsMap: Record<string, string[]> = {
      'transactions': ['amount', 'bank_account_number', 'reference_number'],
      'invoices': ['customer_tin', 'customer_bank_account'],
      'payments': ['reference_number', 'account_number'],
      'users': ['password_hash', 'phone_number'],
      'businesses': ['tin', 'bank_account_number', 'api_keys']
    };

    return sensitiveFieldsMap[tableName] || [];
  }

  private async decryptKeyMaterial(key: EncryptionKey): Promise<string> {
    const masterKey = this.configService.get('MASTER_ENCRYPTION_KEY');
    const [iv, authTag, encrypted] = key.encryptedKey.split(':');
    
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(masterKey, 'hex'),
      Buffer.from(iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}
```

### 3. Database-Level Encryption

```sql
-- PostgreSQL pgcrypto extension for column-level encryption
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Encrypted column example
ALTER TABLE transactions 
ADD COLUMN amount_encrypted BYTEA;

-- Always-encrypted columns for sensitive data
ALTER TABLE business_bank_accounts 
ADD COLUMN account_number_encrypted BYTEA;

ALTER TABLE users 
ADD COLUMN password_hash_encrypted BYTEA;

-- Column-level encryption function
CREATE OR REPLACE FUNCTION encrypt_column(
    plain_text TEXT,
    key_bytes BYTEA
) RETURNS BYTEA AS $$
BEGIN
    RETURN pgp_sym_encrypt(plain_text, key_bytes);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Column-level decryption function
CREATE OR REPLACE FUNCTION decrypt_column(
    cipher_text BYTEA,
    key_bytes BYTEA
) RETURNS TEXT AS $$
BEGIN
    RETURN pgp_sym_decrypt(cipher_text, key_bytes);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Row-Level Security Policy
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_isolation_policy ON audit_logs
    FOR ALL TO application_user
    USING (business_id::text = current_setting('app.current_business_id', true));
```

### 4. Secure Backup Strategy

```typescript
// src/backup/services/backup.service.ts
@Injectable()
export class BackupService {
  constructor(
    private s3Service: S3Service,
    private kmsService: KMSService,
    private auditLogService: AuditLogService,
    private logger: Logger
  ) {}

  // Daily automated backup
  @Cron('0 2 * * *') // 2 AM daily
  async performDailyBackup(): Promise<BackupResult> {
    const backupId = `backup_${Date.now()}`;
    const startTime = Date.now();

    try {
      // Create database backup
      const dbBackup = await this.createDatabaseBackup();

      // Encrypt backup before storage
      const encryptedBackup = await this.encryptBackup(dbBackup);

      // Upload to S3 with versioning
      const s3Key = await this.uploadToS3(encryptedBackup, backupId);

      // Store backup metadata
      await this.storeBackupMetadata({
        backupId,
        s3Key,
        size: encryptedBackup.size,
        checksum: await this.calculateChecksum(encryptedBackup),
        createdAt: new Date(),
        retentionUntil: new Date(Date.now() + 7 * 365 * 24 * 60 * 60 * 1000), // 7 years for financial records
        encrypted: true,
        algorithm: 'AES-256-GCM'
      });

      // Log backup operation
      await this.auditLogService.createLog({
        businessId: 'system',
        operation: 'BACKUP',
        operationType: 'system',
        tableName: 'database',
        recordId: backupId,
        newValues: { backupId, s3Key, size: encryptedBackup.size }
      });

      this.logger.log(`Backup ${backupId} completed successfully`);

      return {
        backupId,
        s3Key,
        size: encryptedBackup.size,
        duration: Date.now() - startTime
      };

    } catch (error) {
      this.logger.error(`Backup ${backupId} failed`, error.stack);
      throw error;
    }
  }

  private async encryptBackup(backup: Buffer): Promise<EncryptedBackup> {
    const key = await this.kmsService.generateDataKey();
    
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key.plaintext, iv);
    
    const encrypted = Buffer.concat([
      cipher.update(backup),
      cipher.final()
    ]);
    
    const authTag = cipher.getAuthTag();
    
    // Encrypt the data key with KMS
    const encryptedKey = await this.kmsService.encrypt(key.ciphertext);

    return {
      data: Buffer.concat([iv, authTag, encrypted]),
      encryptedDataKey: encryptedKey,
      algorithm: 'AES-256-GCM',
      size: backup.length
    };
  }

  private async uploadToS3(backup: EncryptedBackup, backupId: string): Promise<string> {
    const s3Key = `backups/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/${backupId}.enc`;
    
    await this.s3Service.upload({
      Bucket: this.configService.get('BACKUP_S3_BUCKET'),
      Key: s3Key,
      Body: backup.data,
      ServerSideEncryption: 'AES256',
      Metadata: {
        'encrypted-data-key': backup.encryptedDataKey,
        'algorithm': backup.algorithm,
        'backup-id': backupId
      },
      Versioning: true // Enable S3 versioning
    });

    return s3Key;
  }

  // Restore from backup
  async restoreFromBackup(backupId: string, businessId: string): Promise<void> {
    // Verify permissions
    await this.verifyRestorePermissions(businessId);

    // Download encrypted backup
    const s3Key = await this.getBackupS3Key(backupId);
    const encryptedBackup = await this.s3Service.download(s3Key);

    // Decrypt backup
    const decryptedBackup = await this.decryptBackup(encryptedBackup);

    // Verify checksum
    const currentChecksum = await this.calculateChecksum(decryptedBackup);
    const storedChecksum = await this.getStoredChecksum(backupId);
    
    if (currentChecksum !== storedChecksum) {
      throw new BackupIntegrityException('Backup checksum verification failed');
    }

    // Perform restore
    await this.performDatabaseRestore(decryptedBackup);

    // Log restore operation
    await this.auditLogService.createLog({
      businessId,
      operation: 'RESTORE',
      operationType: 'system',
      tableName: 'database',
      recordId: backupId,
      newValues: { backupId, restoredAt: new Date() }
    });
  }

  // Backup retention policy
  @Cron('0 3 * * *') // 3 AM daily
  async enforceRetentionPolicy(): Promise<void> {
    const backups = await this.getExpiredBackups();

    for (const backup of backups) {
      // Move to cold storage first
      await this.moveToGlacier(backup);

      // Delete from standard storage after 30 days in glacier
      await this.scheduleDeletion(backup, 30);
    }
  }
}
```

### 5. Security Configuration

```typescript
// Security configuration for financial data protection
export const securityConfig = {
  // Encryption
  encryption: {
    algorithm: 'AES-256-GCM',
    keyRotationDays: 90,
    fieldEncryptionEnabled: true,
    sensitiveFields: [
      'password',
      'tin',
      'bank_account_number',
      'amount',
      'api_key',
      'secret'
    ]
  },

  // Audit logging
  audit: {
    enabled: true,
    logAllChanges: true,
    logReadAccess: true,
    logDataExports: true,
    retentionYears: 7, // BIR requirement
    checksumVerification: true
  },

  // Backup
  backup: {
    frequency: 'daily',
    encryptionRequired: true,
    offsiteStorage: true,
    retentionYears: 7,
    testingFrequencyDays: 30
  },

  // Access control
  access: {
    mfaRequired: true,
    sessionTimeoutMinutes: 30,
    maxFailedAttempts: 3,
    passwordMinLength: 12,
    passwordRequirements: {
      uppercase: true,
      lowercase: true,
      numbers: true,
      special: true
    }
  }
};
```

This comprehensive audit logging and data protection system provides forensic-level accountability, field-level encryption for sensitive financial data, and a robust backup strategy that meets Philippine BIR requirements for financial record retention.