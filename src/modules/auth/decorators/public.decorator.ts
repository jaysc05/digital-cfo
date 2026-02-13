import { SetMetadata } from '@nestjs/common';

/**
 * Public endpoint decorator
 * Marks endpoints that don't require authentication
 */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
