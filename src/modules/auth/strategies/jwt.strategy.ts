import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity';

/**
 * JWT Payload interface
 * Defines the structure of the JWT token payload
 */
export interface JwtPayload {
  userId: string;
  email: string;
  roles: string[];
  businessIds: string[];
}

/**
 * JWT Strategy
 * Validates JWT tokens from Authorization header
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_SECRET'),
    });
  }

  /**
   * Validate JWT payload and return user data
   * This is called after JWT verification succeeds
   */
  async validate(payload: JwtPayload): Promise<User> {
    // Find user by ID from payload
    const user = await this.userRepository.findOne({
      where: { id: payload.userId },
      relations: ['businessUsers', 'businessUsers.role'],
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return user;
  }
}
