import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto';
import { BookingResponseDto } from '../../bookings/dto/booking-response.dto';

export class RatingResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  customer: UserResponseDto;

  @ApiProperty()
  provider: UserResponseDto;

  @ApiProperty({ type: () => BookingResponseDto })
  booking: BookingResponseDto;

  @ApiProperty({ minimum: 1, maximum: 5 })
  rating: number;

  @ApiProperty({ nullable: true })
  comment?: string;

  @ApiProperty()
  createdAt: Date;

  constructor(partial: Partial<RatingResponseDto>) {
    Object.assign(this, partial);
  }
}
