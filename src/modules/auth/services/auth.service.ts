import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { User } from '../../users/entities/user.entity';
import { Role } from '../../users/entities/role.entity';
import { Business } from '../../businesses/entities/business.entity';
import { BusinessUser } from '../../businesses/entities/business-user.entity';
import { RegisterDto, LoginDto } from '../dto/auth.dto';
import { ChartOfAccountsService } from '../../chart-of-accounts/services/chart-of-accounts.service';

/**
 * Token response interface
 */
export interface AuthResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

/**
 * Authentication Service
 * Handles user registration, login, token generation, and refresh
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
    @InjectRepository(Business)
    private businessRepository: Repository<Business>,
    @InjectRepository(BusinessUser)
    private businessUserRepository: Repository<BusinessUser>,
    private jwtService: JwtService,
    private configService: ConfigService,
    private chartOfAccountsService: ChartOfAccountsService,
  ) {}

  /**
   * Register a new user
   * Optionally creates a business with the user as owner
   */
  async register(registerDto: RegisterDto): Promise<AuthResponse> {
    const { email, password, businessName, businessType } = registerDto;

    // Check if user already exists
    const existingUser = await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = this.userRepository.create({
      email: email.toLowerCase(),
      passwordHash,
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      phoneNumber: registerDto.phoneNumber,
    });

    await this.userRepository.save(user);

    let business = null;

    // Create business if provided
    if (businessName) {
      business = await this.createBusinessForUser(
        user,
        businessName,
        businessType || 'sole_proprietorship',
      );
    }

    // Generate tokens
    const tokens = await this.generateTokens(user, business);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      ...tokens,
    };
  }

  /**
   * Login user with email and password
   */
  async login(loginDto: LoginDto): Promise<AuthResponse> {
    const { email, password } = loginDto;

    // Find user with business relationships
    const user = await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
      relations: ['businessUsers', 'businessUsers.business', 'businessUsers.role'],
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    // Update last login
    await this.userRepository.update(user.id, { lastLoginAt: new Date() });

    // Get primary business (first one)
    const primaryBusiness = user.businessUsers?.[0]?.business || null;

    // Generate tokens
    const tokens = await this.generateTokens(user, primaryBusiness);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      ...tokens,
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      // Verify refresh token
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get('JWT_REFRESH_SECRET'),
      });

      // Find user
      const user = await this.userRepository.findOne({
        where: { id: payload.userId },
        relations: ['businessUsers', 'businessUsers.business', 'businessUsers.role'],
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Get primary business
      const primaryBusiness = user.businessUsers?.[0]?.business || null;

      // Generate new access token
      const accessToken = await this.generateAccessToken(user, primaryBusiness);

      return { accessToken };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  /**
   * Logout user (client-side token removal, optionally blacklist token)
   */
  async logout(refreshToken: string): Promise<void> {
    // In production, you might want to blacklist the refresh token
    // For now, this is a placeholder
    this.logger.log('User logged out');
  }

  /**
   * Create business for user and assign owner role
   */
  private async createBusinessForUser(
    user: User,
    businessName: string,
    businessType: string,
  ): Promise<Business> {
    // Get owner role
    const ownerRole = await this.roleRepository.findOne({
      where: { name: 'owner' },
    });

    if (!ownerRole) {
      throw new Error('Owner role not found in database');
    }

    // Create business
    const business = this.businessRepository.create({
      businessName,
      businessType,
      isActive: true,
    });

    await this.businessRepository.save(business);

    // Create business-user association with owner role
    const businessUser = this.businessUserRepository.create({
      userId: user.id,
      businessId: business.id,
      roleId: ownerRole.id,
      isActive: true,
      joinedAt: new Date(),
    });

    await this.businessUserRepository.save(businessUser);

    // Seed chart of accounts for the business
    await this.chartOfAccountsService.seedPhilippineChartOfAccounts(business.id);

    return business;
  }

  /**
   * Generate access and refresh tokens
   */
  private async generateTokens(
    user: User,
    business: Business | null,
  ): Promise<{ accessToken: string; refreshToken: string; expiresIn: string }> {
    const roles = user.businessUsers
      ?.filter((bu) => bu.isActive)
      .map((bu) => bu.role?.name)
      .filter(Boolean) || [];

    const businessIds = user.businessUsers
      ?.filter((bu) => bu.isActive)
      .map((bu) => bu.businessId) || [];

    const payload = {
      userId: user.id,
      email: user.email,
      roles,
      businessIds,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get('JWT_SECRET'),
      expiresIn: this.configService.get('JWT_EXPIRES_IN'),
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get('JWT_REFRESH_SECRET'),
      expiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN'),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.configService.get('JWT_EXPIRES_IN'),
    };
  }

  /**
   * Generate only access token
   */
  private async generateAccessToken(
    user: User,
    business: Business | null,
  ): Promise<string> {
    const roles = user.businessUsers
      ?.filter((bu) => bu.isActive)
      .map((bu) => bu.role?.name)
      .filter(Boolean) || [];

    const businessIds = user.businessUsers
      ?.filter((bu) => bu.isActive)
      .map((bu) => bu.businessId) || [];

    const payload = {
      userId: user.id,
      email: user.email,
      roles,
      businessIds,
    };

    return this.jwtService.signAsync(payload, {
      secret: this.configService.get('JWT_SECRET'),
      expiresIn: this.configService.get('JWT_EXPIRES_IN'),
    });
  }
}
