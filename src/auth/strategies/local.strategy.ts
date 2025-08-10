import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { User } from '../../users/entities/user.entity';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({ usernameField: 'email' });
  }

  async validate(email: string, password: string) {
    const user = await this.authService.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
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
