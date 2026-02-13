import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { Business } from '../businesses/entities/business.entity';
import { BusinessUser } from '../businesses/entities/business-user.entity';
import { ChartOfAccountsModule } from '../chart-of-accounts/chart-of-accounts.module';

/**
 * Authentication Module
 * Handles all authentication-related functionality
 */
@Module({
  imports: [
    // Passport for JWT authentication
    PassportModule.register({ defaultStrategy: 'jwt' }),

    // JWT configuration
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get('JWT_EXPIRES_IN'),
        },
      }),
    }),

    // TypeORM entities
    TypeOrmModule.forFeature([User, Role, Business, BusinessUser]),

    // Chart of accounts module (for seeding)
    ChartOfAccountsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, RolesGuard],
  exports: [AuthService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
