import { SetMetadata } from '@nestjs/common';

/**
 * Roles decorator key
 */
export const ROLES_KEY = 'roles';

/**
 * Roles decorator
 * Specifies required roles for endpoint access
 * Usage: @Roles('owner', 'accountant')
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
