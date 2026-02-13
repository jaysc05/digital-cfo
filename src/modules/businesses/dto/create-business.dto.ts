import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  MaxLength,
  Matches,
} from 'class-validator';

/**
 * Create Business Data Transfer Object
 */
export class CreateBusinessDto {
  @ApiProperty({
    example: 'Dela Cruz Enterprises',
    description: 'Business name',
  })
  @IsString()
  @MaxLength(255, { message: 'Business name must not exceed 255 characters' })
  businessName: string;

  @ApiPropertyOptional({
    example: 'sole_proprietorship',
    description: 'Type of business entity',
    enum: ['sole_proprietorship', 'corporation', 'partnership'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  businessType?: string;

  @ApiPropertyOptional({
    example: '123456789012',
    description: 'Tax Identification Number (12 digits)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{12}$/, { message: 'TIN must be exactly 12 digits' })
  taxIdentificationNumber?: string;

  @ApiPropertyOptional({
    example: 'Manila',
    description: 'Business city',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({
    example: 'Retail Trade',
    description: 'Industry description',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry?: string;
}
