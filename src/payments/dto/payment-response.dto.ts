import { ApiProperty } from '@nestjs/swagger';
import { PaymentStatus } from '../entities/payment.entity';
import { BookingResponseDto } from '../../bookings/dto/booking-response.dto';

export class PaymentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  currency: string;

  @ApiProperty({ enum: PaymentStatus })
  status: PaymentStatus;

  @ApiProperty()
  paystackReference: string;

  @ApiProperty({ nullable: true })
  paystackAuthorizationUrl?: string;

  @ApiProperty({ type: () => BookingResponseDto })
  booking: BookingResponseDto;

  @ApiProperty()
  createdAt: Date;

  constructor(partial: Partial<PaymentResponseDto>) {
    Object.assign(this, partial);
  }
}
