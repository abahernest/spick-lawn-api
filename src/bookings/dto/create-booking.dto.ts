import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({ description: 'ID of the service provider' })
  @IsUUID()
  @IsNotEmpty()
  providerId: string;

  @ApiProperty({ example: '2023-12-25', description: 'Date of service (YYYY-MM-DD)' })
  @IsDateString()
  @IsNotEmpty()
  serviceDate: Date;

  @ApiProperty({ example: '09:00', description: 'Start time of service (HH:MM)' })
  @IsString()
  @IsNotEmpty()
  startTime: string;

  @ApiProperty({ example: 120, description: 'Duration of service in minutes' })
  @IsNumber()
  @IsNotEmpty()
  durationMinutes: number;

  @ApiProperty({ required: false, description: 'Special instructions for the provider' })
  @IsString()
  @IsOptional()
  specialInstructions?: string;
}
