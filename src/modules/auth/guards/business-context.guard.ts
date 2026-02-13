import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { BusinessesService } from '../../businesses/services/businesses.service';

/**
 * Business Context Guard
 * Ensures user has access to the business specified in the request
 * Extracts businessId from:
 * 1. Route parameter (e.g., /businesses/:id/...)
 * 2. Header (X-Business-Id)
 * 3. Default to first business user belongs to
 */
@Injectable()
export class BusinessContextGuard implements CanActivate {
  constructor(private businessesService: BusinessesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // If no user, let JWT Auth handle it
    if (!user) {
      return true;
    }

    // Try to get business ID from various sources
    let businessId: string | undefined;

    // 1. From route parameter
    if (request.params.businessId) {
      businessId = request.params.businessId;
    }
    // 2. From header
    else if (request.headers['x-business-id']) {
      businessId = request.headers['x-business-id'];
    }
    // 3. Default to first business user belongs to
    else if (user.businessUsers && user.businessUsers.length > 0) {
      const primaryBusiness = user.businessUsers.find(
        (bu: any) => bu.isActive,
      );
      businessId = primaryBusiness?.businessId;
    }

    // If no business ID and endpoint doesn't require business context
    // Allow access (some endpoints like profile don't need business context)
    if (!businessId) {
      // Check if this is a business-scoped endpoint
      const path = request.route?.path || '';
      if (!path.includes('/businesses/') && !path.includes('/transactions')) {
        return true;
      }
      throw new ForbiddenException('Business context required');
    }

    // Verify user has access to this business
    const hasAccess = await this.businessesService.userHasAccess(
      user.id,
      businessId,
    );

    if (!hasAccess) {
      throw new ForbiddenException('Access denied to this business');
    }

    // Set business context for downstream services
    request.businessId = businessId;
    return true;
  }
}
