import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../entities/user.entity';
import { CustomerProfileResponseDto } from './customer-profile.dto';
import { ServiceProviderProfileResponseDto } from './service-provider-profile.dto';

export class UserResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty({ enum: UserRole })
  role: UserRole;

  @ApiProperty({ type: CustomerProfileResponseDto, nullable: true })
  customerProfile?: CustomerProfileResponseDto;

  @ApiProperty({ type: ServiceProviderProfileResponseDto, nullable: true })
  providerProfile?: ServiceProviderProfileResponseDto;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(user: Partial<UserResponseDto>) {
    Object.assign(this, user);
  }
}
