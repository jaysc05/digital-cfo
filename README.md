# Digital CFO Backend

Micro-Enterprise Digital CFO Platform - Backend API

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

## Quick Start

### 1. Clone and Install Dependencies

```bash
# Install dependencies
npm install
```

### 2. Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your database credentials
# Example:
# DATABASE_HOST=localhost
# DATABASE_PORT=5432
# DATABASE_USER=postgres
# DATABASE_PASSWORD=your_password
# DATABASE_NAME=digital_cfo
# JWT_SECRET=your-super-secret-jwt-key
# JWT_EXPIRES_IN=1h
# JWT_REFRESH_SECRET=your-super-secret-refresh-key
# JWT_REFRESH_EXPIRES_IN=7d
```

### 3. Set Up Database

```bash
# Create database
createdb digital_cfo

# The application will auto-create tables on first run (synchronize: true in dev)
```

### 4. Run Development Server

```bash
# Start with hot reload
npm run start:dev

# Or start normally
npm run start
```

### 5. Access the API

- API Server: http://localhost:3001
- API Documentation: http://localhost:3001/api/docs

## Default Roles

The system seeds these roles on first run:
- **owner** - Full access to business data
- **accountant** - Manage financial records and reports
- **viewer** - Read-only access

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /auth/register | Register new user |
| POST | /auth/login | User login |
| POST | /auth/refresh | Refresh access token |
| POST | /auth/logout | User logout |

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /users/me | Get current user profile |

### Businesses
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /businesses | List user's businesses |
| GET | /businesses/:id | Get business details |
| POST | /businesses | Create new business |

## Example: Register a User

```bash
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecureP@ss123",
    "firstName": "John",
    "lastName": "Dela Cruz",
    "businessName": "Dela Cruz Store"
  }'
```

## Example: Login

```bash
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecureP@ss123"
  }'
```

## Example: Get Businesses (with token)

```bash
curl -X GET http://localhost:3001/businesses \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "X-Business-Id: BUSINESS_UUID"
```

## Available Scripts

```bash
npm run start          # Start production server
npm run start:dev     # Start with hot reload
npm run build         # Build for production
npm run lint          # Run ESLint
npm run test          # Run tests
npm run test:cov      # Run tests with coverage
```

## Project Structure

```
src/
├── main.ts                 # Application entry point
├── app.module.ts           # Root module
├── config/                 # Configuration
├── modules/
│   ├── auth/              # Authentication module
│   ├── users/             # Users management
│   ├── businesses/        # Business management
│   └── chart-of-accounts/ # Chart of accounts
└── common/                # Shared utilities
```

## Docker (Optional)

```bash
# Build Docker image
docker build -t digital-cfo-backend .

# Run container
docker run -p 3001:3001 digital-cfo-backend
```

## Tech Stack

- **Framework**: NestJS
- **Language**: TypeScript
- **Database**: PostgreSQL with TypeORM
- **Authentication**: JWT (Passport)
- **Validation**: class-validator
- **API Docs**: Swagger/OpenAPI
- **Password Hashing**: bcrypt

## License

MIT
