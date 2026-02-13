import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Business } from './entities/business.entity';
import { BusinessUser } from './entities/business-user.entity';

/**
 * Businesses Service
 * Handles business-related operations
 */
@Injectable()
export class BusinessesService {
  constructor(
    @InjectRepository(Business)
    private businessRepository: Repository<Business>,
    @InjectRepository(BusinessUser)
    private businessUserRepository: Repository<BusinessUser>,
  ) {}

  /**
   * Find business by ID
   */
  async findById(id: string): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id },
    });

    if (!business) {
      throw new NotFoundException(`Business with ID ${id} not found`);
    }

    return business;
  }

  /**
   * Find all businesses for a user
   */
  async findByUserId(userId: string): Promise<Business[]> {
    const businessUsers = await this.businessUserRepository.find({
      where: { userId, isActive: true },
      relations: ['business'],
    });

    return businessUsers.map((bu) => bu.business);
  }

  /**
   * Check if user has access to business
   */
  async userHasAccess(userId: string, businessId: string): Promise<boolean> {
    const businessUser = await this.businessUserRepository.findOne({
      where: { userId, businessId, isActive: true },
    });

    return !!businessUser;
  }

  /**
   * Get user's role in a business
   */
  async getUserRole(userId: string, businessId: string): Promise<string | null> {
    const businessUser = await this.businessUserRepository.findOne({
      where: { userId, businessId },
      relations: ['role'],
    });

    return businessUser?.role?.name || null;
  }

  /**
   * Create business for user (owner)
   */
  async createForUser(
    userId: string,
    businessData: Partial<Business>,
    roleId: string,
  ): Promise<Business> {
    // Create business
    const business = this.businessRepository.create({
      ...businessData,
      isActive: true,
    });

    await this.businessRepository.save(business);

    // Associate user with business as owner
    const businessUser = this.businessUserRepository.create({
      userId,
      businessId: business.id,
      roleId,
      isActive: true,
      joinedAt: new Date(),
    });

    await this.businessUserRepository.save(businessUser);

    return business;
  }

  /**
   * Verify business access and throw if denied
   */
  async verifyAccess(userId: string, businessId: string): Promise<void> {
    const hasAccess = await this.userHasAccess(userId, businessId);

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this business');
    }
  }
}
