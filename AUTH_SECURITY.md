# Authentication & Authorization Design - Digital CFO SaaS

## Authentication Flow Overview

The platform implements a secure JWT-based authentication system with role-based access control (RBAC) designed specifically for multi-tenant financial applications. The flow ensures secure user sessions while maintaining strict data isolation between businesses.

### Authentication Flow Diagram (Text-based)

```
┌─────────────────┐    1. Login Request    ┌─────────────────┐
│   Frontend      │ ──────────────────▶   │   Auth API      │
│ (React/PWA)     │                      │   Controller    │
└─────────────────┘                      └─────────────────┘
        │                                        │
        │       2. Validate Credentials          │
        │ ◀───────────────────────────────────── │
        │                                        │
        │ 3. Generate JWT + Refresh Token        │
        │ ◀───────────────────────────────────── │
        │                                        │
        │ 4. Store Tokens (Secure Storage)       │
        │ ◀───────────────────────────────────── │
        │                                        │
        │       5. API Request with Token       │
        │ ──────────────────▶                   │
        │                                        │
        │ 6. Verify JWT + Business Context      │
        │ ◀───────────────────────────────────── │
        │                                        │
        │       7. Return Protected Data        │
        │ ◀───────────────────────────────────── │
```

## Middleware Structure

### 1. Authentication Guard (JWT Verification)

```typescript
// src/common/guards/auth.guard.ts
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private jwtService: JwtService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Access token required');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET,
      });

      // Attach user payload to request
      request['user'] = payload;
      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
```

### 2. Business Context Guard (Multi-tenant Isolation)

```typescript
// src/common/guards/business-context.guard.ts
import { Injectable, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { BusinessService } from '@/services/business.service';

@Injectable()
export class BusinessContextGuard {
  constructor(private businessService: BusinessService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const businessId = request.params.businessId || request.headers['x-business-id'];

    if (!businessId) {
      throw new ForbiddenException('Business context required');
    }

    // Verify user has access to this business
    const hasAccess = await this.businessService.userHasBusinessAccess(
      user.userId,
      businessId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this business');
    }

    // Set business context for downstream services
    request['businessId'] = businessId;
    return true;
  }
}
```

### 3. Role-Based Authorization Guard

```typescript
// src/common/guards/roles.guard.ts
import { Injectable, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '@/decorators/roles.decorator';

@Injectable()
export class RolesGuard {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true; // No specific roles required
    }

    const { user } = context.switchToHttp().getRequest();
    
    if (!user || !user.roles) {
      throw new ForbiddenException('User roles not found');
    }

    const hasRequiredRole = requiredRoles.some((role) => 
      user.roles.includes(role)
    );

    if (!hasRequiredRole) {
      throw new ForbiddenException(`Requires ${requiredRoles.join(' or ')} role`);
    }

    return true;
  }
}
```

### 4. Sensitive Action Logging Middleware

```typescript
// src/common/middleware/audit.middleware.ts
import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { AuditLogService } from '@/services/audit-log.service';

@Injectable()
export class AuditMiddleware implements NestMiddleware {
  private readonly logger = new Logger(AuditMiddleware.name);

  constructor(private auditLogService: AuditLogService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const sensitiveEndpoints = [
      '/auth/login',
      '/auth/register',
      '/auth/reset-password',
      '/transactions/create',
      '/invoices/create',
      '/payments/create',
      '/users/invite',
      '/businesses/create',
    ];

    const isSensitive = sensitiveEndpoints.some(endpoint => 
      req.path.includes(endpoint)
    );

    if (isSensitive) {
      const startTime = Date.now();
      
      // Capture original response methods
      const originalSend = res.send;
      res.send = function(data) {
        const responseTime = Date.now() - startTime;
        
        // Log audit entry
        this.logSensitiveAction(req, res, responseTime, data);
        
        return originalSend.call(this, data);
      }.bind(this);
    }

    next();
  }

  private async logSensitiveAction(
    req: Request,
    res: Response,
    responseTime: number,
    responseData: any
  ) {
    try {
      const auditLog = {
        businessId: req['businessId'],
        userId: req['user']?.userId,
        userEmail: req['user']?.email,
        endpoint: req.path,
        method: req.method,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        requestBody: this.sanitizeRequestBody(req.body),
        responseStatus: res.statusCode,
        responseTime,
        timestamp: new Date(),
      };

      await this.auditLogService.createLog(auditLog);
    } catch (error) {
      this.logger.error('Failed to log audit entry', error);
    }
  }

  private sanitizeRequestBody(body: any): any {
    const sensitiveFields = ['password', 'currentPassword', 'newPassword', 'token'];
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

## Authentication Endpoints

### 1. Registration Endpoint

```typescript
// src/auth/controllers/auth.controller.ts
import { 
  Controller, 
  Post, 
  Body, 
  HttpCode, 
  HttpStatus,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from '../services/auth.service';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register new user' })
  @ApiResponse({ status: 201, description: 'User successfully registered' })
  async register(@Body(ValidationPipe) registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  async login(@Body(ValidationPipe) loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  async refreshToken(@Body('refreshToken') refreshToken: string) {
    return this.authService.refreshToken(refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout user' })
  async logout(@Body('refreshToken') refreshToken: string) {
    return this.authService.logout(refreshToken);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  async requestPasswordReset(@Body('email') email: string) {
    return this.authService.requestPasswordReset(email);
  }
}

// src/auth/dto/register.dto.ts
import { 
  IsEmail, 
  IsString, 
  MinLength, 
  MaxLength, 
  Matches,
  IsOptional 
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message: 'Password must contain uppercase, lowercase, number and special character'
  })
  password: string;

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  firstName: string;

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  lastName: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  businessName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  businessType?: string;
}

// src/auth/dto/login.dto.ts
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}
```

### 2. Authentication Service Implementation

```typescript
// src/auth/services/auth.service.ts
import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { BcryptService } from '@/services/bcrypt.service';
import { UsersService } from '@/services/users.service';
import { BusinessUsersService } from '@/services/business-users.service';
import { RegisterDto, LoginDto } from '../dto';
import { TokenPayload, AuthResponse } from '../interfaces/auth.interface';
import { AuditLogService } from '@/services/audit-log.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly bcryptService: BcryptService,
    private readonly usersService: UsersService,
    private readonly businessUsersService: BusinessUsersService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async register(registerDto: RegisterDto): Promise<AuthResponse> {
    const { email, password, businessName, businessType } = registerDto;

    // Check if user already exists
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password with bcrypt
    const hashedPassword = await this.bcryptService.hash(password);

    // Create user
    const user = await this.usersService.create({
      email,
      passwordHash: hashedPassword,
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      phoneNumber: registerDto.phoneNumber,
    });

    // Create business if provided
    if (businessName) {
      const business = await this.businessService.create({
        businessName,
        businessType: businessType || 'sole_proprietorship',
      });

      // Assign user as owner
      await this.businessUsersService.create({
        userId: user.id,
        businessId: business.id,
        roleId: await this.getRoleIdByName('owner'),
      });
    }

    // Generate tokens
    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      roles: ['owner'], // Will be populated from database
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.generateAccessToken(payload),
      this.generateRefreshToken(payload),
    ]);

    // Store refresh token
    await this.storeRefreshToken(user.id, refreshToken);

    // Log registration
    await this.auditLogService.createLog({
      userId: user.id,
      userEmail: user.email,
      action: 'USER_REGISTERED',
      ipAddress: '', // Will be set by middleware
      userAgent: '', // Will be set by middleware
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      accessToken,
      refreshToken,
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    };
  }

  async login(loginDto: LoginDto): Promise<AuthResponse> {
    const { email, password } = loginDto;

    // Find user with business relationships
    const user = await this.usersService.findByEmailWithBusinesses(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await this.bcryptService.verify(
      password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Get user roles
    const roles = await this.businessUsersService.getUserRoles(user.id);

    // Generate tokens
    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      roles,
      businessIds: user.businessUsers.map(bu => bu.businessId),
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.generateAccessToken(payload),
      this.generateRefreshToken(payload),
    ]);

    // Store refresh token
    await this.storeRefreshToken(user.id, refreshToken);

    // Update last login
    await this.usersService.updateLastLogin(user.id);

    // Log successful login
    await this.auditLogService.createLog({
      userId: user.id,
      userEmail: user.email,
      action: 'USER_LOGIN',
      ipAddress: '', // Will be set by middleware
      userAgent: '', // Will be set by middleware
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles,
        businesses: user.businessUsers.map(bu => ({
          id: bu.business.id,
          name: bu.business.businessName,
          role: bu.role.name,
        })),
      },
      accessToken,
      refreshToken,
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    };
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });

      // Verify refresh token exists in database
      const storedToken = await this.getStoredRefreshToken(payload.userId);
      if (!storedToken || storedToken !== refreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Generate new access token
      const newAccessToken = await this.generateAccessToken({
        userId: payload.userId,
        email: payload.email,
        roles: payload.roles,
        businessIds: payload.businessIds,
      });

      return { accessToken: newAccessToken };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });

      // Remove refresh token from database
      await this.removeRefreshToken(payload.userId);

      // Log logout
      await this.auditLogService.createLog({
        userId: payload.userId,
        action: 'USER_LOGOUT',
        ipAddress: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
      });
    } catch (error) {
      // Log error but don't throw - logout should always succeed
      console.error('Logout error:', error);
    }
  }

  private async generateAccessToken(payload: TokenPayload): Promise<string> {
    return this.jwtService.signAsync(payload, {
      secret: process.env.JWT_SECRET,
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
      issuer: 'digital-cfo-saas',
      audience: 'digital-cfo-client',
    });
  }

  private async generateRefreshToken(payload: TokenPayload): Promise<string> {
    return this.jwtService.signAsync(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
      issuer: 'digital-cfo-saas',
      audience: 'digital-cfo-client',
    });
  }
}
```

## Role-Based Access Control Implementation

### 1. Roles Decorator

```typescript
// src/common/decorators/roles.decorator
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
```

### 2. Usage Example in Controllers

```typescript
// src/transactions/controllers/transactions.controller.ts
import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '@/common/guards/auth.guard';
import { BusinessContextGuard } from '@/common/guards/business-context.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';

@Controller('transactions')
@UseGuards(JwtAuthGuard, BusinessContextGuard, RolesGuard)
export class TransactionsController {
  
  @Get()
  @Roles('owner', 'accountant', 'viewer')
  async getTransactions() {
    // All roles can view transactions
  }

  @Post()
  @Roles('owner', 'accountant')
  async createTransaction(@Body() createTransactionDto: CreateTransactionDto) {
    // Only owner and accountant can create transactions
  }

  @Put(':id')
  @Roles('owner', 'accountant')
  async updateTransaction(@Param('id') id: string, @Body() updateDto: UpdateTransactionDto) {
    // Only owner and accountant can modify transactions
  }

  @Delete(':id')
  @Roles('owner')
  async deleteTransaction(@Param('id') id: string) {
    // Only owner can delete transactions
  }
}
```

## Security Best Practices Checklist

### ✅ Authentication Security
- [ ] **Strong Password Requirements**
  - Minimum 8 characters
  - Upper/lower case letters
  - Numbers and special characters
  - Password strength meter on frontend

- [ ] **Secure Password Storage**
  - Bcrypt with salt rounds ≥12
  - Never store plaintext passwords
  - Regular hash algorithm updates

- [ ] **JWT Security**
  - Short-lived access tokens (1-2 hours)
  - Longer refresh tokens (7-30 days)
  - Strong secret keys (256-bit minimum)
  - Token revocation mechanism

- [ ] **Rate Limiting**
  - Login attempts: 5 per 15 minutes
  - Password reset requests: 3 per hour
  - API requests: 1000 per hour per user
  - IP-based blocking for abuse

### ✅ Authorization Security
- [ ] **Multi-tenant Data Isolation**
  - Row-level security (RLS) in database
  - Business context validation on all requests
  - Regular access permission audits

- [ ] **Role-Based Access Control**
  - Principle of least privilege
  - Regular role permission reviews
  - Audit trails for permission changes

- [ ] **Session Management**
  - Secure refresh token storage
  - Automatic session expiration
  - Concurrent session limits
  - Logout on all devices option

### ✅ Data Protection
- [ ] **Encryption**
  - TLS 1.3 for all communications
  - AES-256 encryption for sensitive data
  - Database encryption at rest
  - Environment variable encryption

- [ ] **PII Protection**
  - Data masking in logs
  - GDPR-like compliance measures
  - Regular data deletion policies
  - Secure data backup procedures

- [ ] **Input Validation**
  - SQL injection prevention
  - XSS protection
  - CSRF tokens
  - Request payload size limits

### ✅ Monitoring & Auditing
- [ ] **Comprehensive Logging**
  - All authentication events
  - Financial transaction changes
  - Permission modifications
  - Failed access attempts

- [ ] **Security Monitoring**
  - Real-time threat detection
  - Anomaly detection algorithms
  - Automated security alerts
  - Regular security scans

- [ ] **Audit Trails**
  - Immutable audit logs
  - Chain of custody for financial data
  - Regulatory compliance reporting
  - Long-term log retention

### ✅ Infrastructure Security
- [ ] **Network Security**
  - VPC isolation
  - Firewall configurations
  - VPN access for admin
  - DDoS protection

- [ ] **Application Security**
  - Dependency vulnerability scanning
  - Regular security patches
  - Container security scanning
  - OWASP Top 10 compliance

- [ ] **Compliance**
  - Philippine data privacy laws
  - BIR compliance requirements
  - Financial industry standards
  - Regular security audits

### ✅ Incident Response
- [ ] **Breach Response Plan**
  - 24/7 security monitoring
  - Immediate incident response team
  - Customer notification procedures
  - Regulatory reporting requirements

- [ ] **Business Continuity**
  - Disaster recovery procedures
  - Regular backup testing
  - Redundancy across availability zones
  - Service level agreements (SLAs)

### ✅ Development Security
- [ ] **Secure Development Practices**
  - Code reviews with security focus
  - Static code analysis
  - Security testing in CI/CD
  - Developer security training

- [ ] **Secret Management**
  - Environment-specific configurations
  - Encrypted secret storage
  - Secret rotation policies
  - Access logging for sensitive operations

This comprehensive security design ensures robust protection of financial data while maintaining usability and performance for the Digital CFO platform.