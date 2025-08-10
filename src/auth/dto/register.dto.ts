import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsEnum,
  IsArray,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
  IsStrongPassword,
} from 'class-validator';
import { UserRole } from '../../users/entities/user.entity';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'S$curepassw0rd' })
  @IsString()
  @IsNotEmpty()
  @IsStrongPassword(
    {
      minLowercase: 1,
      minUppercase: 1,
      minSymbols: 1,
      minLength: 8,
      minNumbers: 1,
    },
    {
      message:
        'Password must contain at least 8 characters, including uppercase, lowercase, numbers, and symbols.',
    },
  )
  password: string;

  @ApiProperty({ enum: UserRole, example: UserRole.CUSTOMER })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({ example: 'John', required: false })
  @IsString()
  @IsOptional()
  firstName?: string;

  @ApiProperty({ example: 'Doe', required: false })
  @IsString()
  @IsOptional()
  lastName?: string;

  @ApiProperty({ example: '123 Main St', required: false })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiProperty({ example: '+1234567890', required: false })
  @IsPhoneNumber()
  @IsOptional()
  phone?: string;

  @ApiProperty({ example: 'Green Thumb Services', required: false })
  @IsString()
  @IsOptional()
  businessName?: string;

  @ApiProperty({ example: ['New York', 'Brooklyn'], required: false, type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  serviceAreas?: string[];

  @ApiProperty({ example: 25.5, required: false })
  @IsNumber()
  @IsOptional()
  hourlyRate?: number;
}
