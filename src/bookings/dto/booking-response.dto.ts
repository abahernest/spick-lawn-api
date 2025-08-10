import { ApiProperty } from '@nestjs/swagger';
import { BookingStatus } from '../entities/booking.entity';
import { UserResponseDto } from '../../users/dto/user-response.dto';
import { PaymentResponseDto } from '../../payments/dto/payment-response.dto';
import { AvailabilitySlotResponseDto } from './availability-slot.dto';
import { RatingResponseDto } from '../../ratings/dto/rating-response.dto';

export class BookingResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  customer: UserResponseDto;

  @ApiProperty()
  provider: UserResponseDto;

  @ApiProperty({ type: Date, format: 'date' })
  serviceDate: Date;

  @ApiProperty({ example: '09:00' })
  startTime: string;

  @ApiProperty({ example: 120 })
  durationMinutes: number;

  @ApiProperty({ example: '11:00' })
  endTime: string;

  @ApiProperty({ enum: BookingStatus })
  status: BookingStatus;

  @ApiProperty({ type: Number, format: 'decimal' })
  price: number;

  @ApiProperty({ nullable: true })
  specialInstructions?: string;

  @ApiProperty({ type: () => PaymentResponseDto, nullable: true })
  payment?: PaymentResponseDto;

  @ApiProperty({ type: AvailabilitySlotResponseDto, nullable: true })
  availabilitySlot?: AvailabilitySlotResponseDto;

  @ApiProperty({ type: () => RatingResponseDto, nullable: true })
  rating?: RatingResponseDto;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(partial: Partial<BookingResponseDto>) {
    Object.assign(this, partial);
  }
}
