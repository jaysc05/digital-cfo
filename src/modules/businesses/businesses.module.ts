import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Business } from './entities/business.entity';
import { BusinessUser } from './entities/business-user.entity';
import { BusinessesService } from './services/businesses.service';
import { BusinessesController } from './controllers/businesses.controller';

/**
 * Businesses Module
 * Handles business management functionality
 */
@Module({
  imports: [TypeOrmModule.forFeature([Business, BusinessUser])],
  controllers: [BusinessesController],
  providers: [BusinessesService],
  exports: [BusinessesService],
})
export class BusinessesModule {}
