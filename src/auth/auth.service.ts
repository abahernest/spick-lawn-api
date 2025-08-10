import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { UserRole } from '../users/entities/user.entity';
import { BadRequestException } from '../common/exceptions/bad-request.exception';
import { JWTPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.usersService.findByEmail(email, true);
    if (user) {
      const passwordMatch = await bcrypt.compare(pass, user.password!);
      if (passwordMatch) {
        delete user.password;
        return user;
      }
    }
    return null;
  }

  login(user: any) {
    const payload: JWTPayload = {
      email: user.email,
      sub: user.id,
      role: user.role,
    };
    return {
      accessToken: this.jwtService.sign(payload),
    };
  }

  async register(registerDto: RegisterDto) {
    const createUser = async () =>
      this.usersService.create({
        email: registerDto.email,
        password: registerDto.password,
        role: registerDto.role,
      });

    let user: User;

    if (registerDto.role === UserRole.CUSTOMER) {
      user = await createUser();
      await this.usersService.createCustomerProfile(user.id, {
        firstName: registerDto.firstName || '',
        lastName: registerDto.lastName || '',
        address: registerDto.address || '',
        phone: registerDto.phone || '',
      });
    } else if (registerDto.role === UserRole.PROVIDER) {
      user = await createUser();
      await this.usersService.createServiceProviderProfile(user.id, {
        businessName: registerDto.businessName || '',
        serviceAreas: registerDto.serviceAreas || [],
        hourlyRate: registerDto.hourlyRate || 0,
      });
    } else {
      throw new BadRequestException('invalid role');
    }

    return this.usersService.sanitizeUser(user);
  }

  async verifyPayload(payload: JWTPayload): Promise<User> {
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
