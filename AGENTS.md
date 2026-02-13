# Agent Guidelines - Digital CFO Backend

This file contains essential guidelines for AI agents working on the Digital CFO backend codebase.

## Development Commands

### Package Management
```bash
npm install                    # Install dependencies
npm update                     # Update dependencies
npm run dev                    # Start development server
npm run build                  # Build for production
npm start                      # Start production server
```

### Code Quality
```bash
npm run lint                   # Run ESLint
npm run lint:fix              # Auto-fix linting issues
npm run format                 # Format code with Prettier
npm run typecheck              # Run TypeScript compiler checks
npm run test                   # Run all tests
npm run test:watch            # Run tests in watch mode
npm run test:coverage         # Run tests with coverage report
npm run test:unit <file>      # Run single test file
```

### Database
```bash
npm run db:migrate             # Run database migrations
npm run db:seed                # Seed database with sample data
npm run db:reset               # Reset database
npm run db:studio              # Open database management UI
```

## Code Style Guidelines

### TypeScript Configuration
- **Strict Mode**: Always use TypeScript strict mode
- **Type Annotations**: Use explicit types for public APIs, inference for internal code
- **Interfaces**: Use `interface` for object shapes, `type` for unions/primitives
- **Enums**: Prefer string enums for configuration constants

### Import Organization
```typescript
// 1. Node.js built-ins
import { Logger } from '@nestjs/common';
import { Request, Response } from 'express';

// 2. External libraries
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';

// 3. Internal modules (absolute paths with @/)
import { Business } from '@/entities/business.entity';
import { CreateTransactionDto } from '@/dto/transaction.dto';
import { TransactionService } from '@/services/transaction.service';
```

### Naming Conventions

**Files and Directories**
- **Components**: `kebab-case.service.ts`, `kebab-case.controller.ts`
- **DTOs**: `kebab-case.dto.ts`
- **Entities**: `kebab-case.entity.ts`
- **Interfaces**: `kebab-case.interface.ts`
- **Constants**: `UPPER_SNAKE_CASE.ts`

**Code Elements**
- **Classes**: `PascalCase` (`TransactionService`, `BusinessController`)
- **Methods/Functions**: `camelCase` (`calculateTax`, `createTransaction`)
- **Variables**: `camelCase` (`businessId`, `totalAmount`)
- **Constants**: `UPPER_SNAKE_CASE` (`MAX_RETRY_ATTEMPTS`, `DEFAULT_TAX_RATE`)
- **Interfaces**: `PascalCase` with `I` prefix (`IBusiness`, `ITransaction`)
- **Types**: `PascalCase` with descriptive suffix (`BusinessEntity`, `TaxCalculationResult`)

### Error Handling

**Controller Layer**
```typescript
@Post()
async createTransaction(@Body() dto: CreateTransactionDto) {
  try {
    return await this.transactionService.create(dto);
  } catch (error) {
    if (error instanceof ValidationException) {
      throw new BadRequestException(error.message);
    }
    throw new InternalServerErrorException('Failed to create transaction');
  }
}
```

**Service Layer**
```typescript
async calculateTax(businessId: string): Promise<TaxResult> {
  try {
    const business = await this.businessRepository.findOne(businessId);
    if (!business) {
      throw new NotFoundException(`Business ${businessId} not found`);
    }
    // Business logic here
    return result;
  } catch (error) {
    this.logger.error(`Tax calculation failed for business ${businessId}`, error.stack);
    throw error; // Re-throw for controller to handle
  }
}
```

**Custom Exceptions**
```typescript
export class InsufficientBalanceException extends BadRequestException {
  constructor(accountId: string) {
    super(`Insufficient balance in account ${accountId}`);
  }
}

export class DuplicateTransactionException extends ConflictException {
  constructor(transactionId: string) {
    super(`Transaction ${transactionId} already exists`);
  }
}
```

### Database Guidelines

**Entity Structure**
```typescript
@Entity('businesses')
export class Business {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 13, unique: true })
  tin: string; // Tax Identification Number

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @OneToMany(() => Transaction, transaction => transaction.business)
  transactions: Transaction[];
}
```

**Repository Patterns**
- Use TypeORM repositories with transaction support
- Implement custom repositories in separate files
- Always use transactions for multi-entity operations
- Add indexes for frequently queried columns

### API Design

**REST Endpoints**
```typescript
// Standard CRUD patterns
GET    /businesses              // List all businesses
POST   /businesses              // Create new business
GET    /businesses/:id          // Get specific business
PATCH  /businesses/:id          // Update business
DELETE /businesses/:id          // Delete business

// Nested resources
GET    /businesses/:id/transactions
POST   /businesses/:id/transactions
```

**GraphQL Schema**
```typescript
@ObjectType()
export class BusinessType {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  @Field(() => [TransactionType])
  transactions: TransactionType[];
}
```

### Validation

**DTO Structure**
```typescript
export class CreateTransactionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  description: string;

  @IsNumber()
  @IsPositive()
  @Max(999999999)
  amount: number;

  @IsEnum(TransactionType)
  type: TransactionType;

  @IsUUID()
  accountId: string;
}
```

### Testing Guidelines

**Unit Tests**
```typescript
describe('TransactionService', () => {
  let service: TransactionService;
  let repository: Repository<Transaction>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        TransactionService,
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<TransactionService>(TransactionService);
    repository = module.get<Repository<Transaction>>(getRepositoryToken(Transaction));
  });

  describe('create', () => {
    it('should create a transaction successfully', async () => {
      const transactionData = { /* test data */ };
      const expected = { /* expected result */ };
      
      jest.spyOn(repository, 'save').mockResolvedValue(expected);
      
      const result = await service.create(transactionData);
      expect(result).toEqual(expected);
    });
  });
});
```

**Integration Tests**
- Test actual database operations
- Mock external APIs (payment gateways, BIR services)
- Use test database with proper cleanup

### Environment Configuration

**Required Environment Variables**
```bash
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/digital_cfo

# Authentication
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=24h

# External APIs
GCASH_API_KEY=your-gcash-key
PAYMAYA_SECRET_KEY=your-paymaya-key

# Redis
REDIS_URL=redis://localhost:6379

# File Storage
AWS_S3_BUCKET=your-bucket-name
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
```

### Security Guidelines

- **Input Validation**: Always validate DTOs with class-validator
- **SQL Injection**: Use parameterized queries (TypeORM handles this)
- **Authentication**: Use JWT with refresh tokens
- **Authorization**: Implement role-based access control
- **Data Encryption**: Encrypt sensitive data at rest
- **Logging**: Never log sensitive information (passwords, API keys)

### Performance Guidelines

- **Database Queries**: Use select optimization and proper indexing
- **Caching**: Implement Redis caching for frequently accessed data
- **Async Operations**: Use async/await consistently
- **Error Handling**: Implement proper error boundaries
- **Memory Management**: Avoid memory leaks in long-running processes

### Code Review Checklist

- [ ] TypeScript strict mode compliance
- [ ] Proper error handling and logging
- [ ] Database transaction usage where needed
- [ ] Input validation and sanitization
- [ ] Security considerations
- [ ] Performance implications
- [ ] Test coverage (>80% for critical paths)
- [ ] Documentation updates
- [ ] Environment variable handling