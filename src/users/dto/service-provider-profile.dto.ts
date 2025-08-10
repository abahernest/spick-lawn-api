import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNumber, IsString } from 'class-validator';

export class ServiceProviderProfileDto {
  @ApiProperty()
  @IsString()
  businessName: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  serviceAreas: string[];

  @ApiProperty()
  @IsNumber()
  hourlyRate: number;

  @ApiProperty({ required: false })
  @IsString()
  description?: string;
}

export class ServiceProviderProfileResponseDto extends ServiceProviderProfileDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  isVerified: boolean;

  @ApiProperty()
  createdAt: Date;
}
