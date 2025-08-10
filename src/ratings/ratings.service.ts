import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rating } from './entities/rating.entity';
import { User } from '../users/entities/user.entity';
import { CreateRatingDto } from './dto/create-rating.dto';
import { BookingStatus } from '../bookings/entities/booking.entity';
import { BookingsService } from '../bookings/bookings.service';

@Injectable()
export class RatingsService {
  constructor(
    @InjectRepository(Rating)
    private ratingRepository: Repository<Rating>,
    private bookingService: BookingsService,
  ) {}

  async createRating(customer: User, createRatingDto: CreateRatingDto): Promise<Rating> {
    const booking = await this.bookingService.findBookingById(createRatingDto.bookingId, customer);

    // const booking = await this.bookingRepository.findOne({
    //   where: { id: createRatingDto.bookingId },
    //   relations: ['customer', 'provider'],
    // });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Verify customer owns the booking
    if (booking.customer.id !== customer.id) {
      throw new ForbiddenException('You can only rate your own bookings');
    }

    // Verify booking is completed
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('You can only rate completed bookings');
    }

    // Check if booking already has a rating
    const existingRating = await this.ratingRepository.findOne({
      where: { booking: { id: createRatingDto.bookingId } },
    });

    if (existingRating) {
      throw new BadRequestException('This booking has already been rated');
    }

    // Create new rating
    const rating = this.ratingRepository.create({
      rating: createRatingDto.rating,
      comment: createRatingDto.comment,
      customer,
      provider: booking.provider,
      booking,
    });

    return this.ratingRepository.save(rating);
  }

  async getProviderRatings(providerId: string): Promise<Rating[]> {
    return this.ratingRepository.find({
      where: { provider: { id: providerId } },
      relations: ['customer', 'booking'],
      order: { createdAt: 'DESC' },
    });
  }

  async getProviderAverageRating(providerId: string): Promise<number> {
    const result = await this.ratingRepository
      .createQueryBuilder('rating')
      .select('AVG(rating.rating)', 'average')
      .where('rating.providerId = :providerId', { providerId })
      .getRawOne();

    return parseFloat(result.average) || 0;
  }

  async getRatingById(id: string): Promise<Rating> {
    const rating = await this.ratingRepository.findOne({
      where: { id },
      relations: ['customer', 'provider', 'booking'],
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    return rating;
  }

  async getBookingRating(bookingId: string): Promise<Rating | null> {
    return this.ratingRepository.findOne({
      where: { booking: { id: bookingId } },
      relations: ['customer', 'provider'],
    });
  }
}
