import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Param,
  ParseUUIDPipe,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { BusinessesService } from '../services/businesses.service';
import { CreateBusinessDto } from '../dto/create-business.dto';

/**
 * Businesses Controller
 * Handles business management endpoints
 */
@ApiTags('Businesses')
@Controller('businesses')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  /**
   * Get all businesses for current user
   * GET /businesses
   */
  @Get()
  @ApiOperation({ summary: 'Get all businesses for current user' })
  async getBusinesses(@Request() req: any) {
    const businesses = await this.businessesService.findByUserId(req.user.id);

    return businesses.map((business) => ({
      id: business.id,
      businessName: business.businessName,
      businessType: business.businessType,
      taxIdentificationNumber: business.taxIdentificationNumber,
      industryCode: business.industryCode,
      baseCurrency: business.baseCurrency,
      subscriptionPlan: business.subscriptionPlan,
      isActive: business.isActive,
      createdAt: business.createdAt,
    }));
  }

  /**
   * Get specific business
   * GET /businesses/:id
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get specific business by ID' })
  async getBusiness(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    // Verify access
    await this.businessesService.verifyAccess(req.user.id, id);

    const business = await this.businessesService.findById(id);

    return {
      id: business.id,
      businessName: business.businessName,
      businessType: business.businessType,
      taxIdentificationNumber: business.taxIdentificationNumber,
      businessAddress: business.businessAddress,
      contactInformation: business.contactInformation,
      industryCode: business.industryCode,
      fiscalYearStart: business.fiscalYearStart,
      baseCurrency: business.baseCurrency,
      subscriptionPlan: business.subscriptionPlan,
      isActive: business.isActive,
      createdAt: business.createdAt,
    };
  }

  /**
   * Create new business
   * POST /businesses
   */
  @Post()
  @ApiOperation({ summary: 'Create a new business' })
  async createBusiness(
    @Request() req: any,
    @Body(ValidationPipe) createBusinessDto: CreateBusinessDto,
  ) {
    // Get owner role
    // This would typically come from a service
    const roleId = 'owner-role-id'; // This should be fetched from RolesService

    const business = await this.businessesService.createForUser(
      req.user.id,
      createBusinessDto,
      roleId,
    );

    return {
      id: business.id,
      businessName: business.businessName,
      businessType: business.businessType,
      taxIdentificationNumber: business.taxIdentificationNumber,
      isActive: business.isActive,
      createdAt: business.createdAt,
    };
  }
}
