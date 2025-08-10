import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { JWTPayload } from '../interfaces/jwt-payload.interface';
import { User } from '../../users/entities/user.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req) => {
          return req?.cookies?.access_token || req?.headers?.authorization?.replace('Bearer ', '');
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_SECRET'),
    });
  }

  async validate(payload: JWTPayload) {
    const user = await this.authService.verifyPayload(payload);
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      bookings: user.bookings,
      providerRatings: user.providerRatings,
      customerRatings: user.customerRatings,
      providerProfile: user.providerProfile,
      customerProfile: user.customerProfile,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
