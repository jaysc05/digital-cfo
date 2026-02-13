import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { BusinessesModule } from './modules/businesses/businesses.module';
import { ChartOfAccountsModule } from './modules/chart-of-accounts/chart-of-accounts.module';

/**
 * Root application module
 * Configures all feature modules and global configurations
 */
@Module({
  imports: [
    // Load environment configuration globally
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validationSchema: (config) => ({
        // Database configuration
        DATABASE_HOST: config.required('DATABASE_HOST'),
        DATABASE_PORT: config.required('DATABASE_PORT'),
        DATABASE_USER: config.required('DATABASE_USER'),
        DATABASE_PASSWORD: config.required('DATABASE_PASSWORD'),
        DATABASE_NAME: config.required('DATABASE_NAME'),

        // JWT configuration
        JWT_SECRET: config.required('JWT_SECRET'),
        JWT_EXPIRES_IN: config.required('JWT_EXPIRES_IN'),
        JWT_REFRESH_SECRET: config.required('JWT_REFRESH_SECRET'),
        JWT_REFRESH_EXPIRES_IN: config.required('JWT_REFRESH_EXPIRES_IN'),

        // Server configuration
        PORT: config.defaulted('PORT', 3001),
        CORS_ORIGIN: config.defaulted('CORS_ORIGIN', 'http://localhost:3000'),
      }),
    }),

    // TypeORM database configuration
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DATABASE_HOST'),
        port: configService.get('DATABASE_PORT'),
        username: configService.get('DATABASE_USER'),
        password: configService.get('DATABASE_PASSWORD'),
        database: configService.get('DATABASE_NAME'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: process.env.NODE_ENV !== 'production', // Disable in production
        logging: process.env.NODE_ENV !== 'production',
        ssl:
          process.env.NODE_ENV === 'production'
            ? { rejectUnauthorized: false }
            : false,
      }),
    }),

    // Feature modules
    AuthModule,
    UsersModule,
    BusinessesModule,
    ChartOfAccountsModule,
  ],
})
export class AppModule {}
