import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class InitializePaymentDto {
  @ApiProperty({ example: 'customer@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'https://yourdomain.com/payment/callback' })
  @IsString()
  @IsNotEmpty()
  callbackUrl: string;
}
