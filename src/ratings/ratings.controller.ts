import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { RatingsService } from './ratings.service';
import { CreateRatingDto } from './dto/create-rating.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RatingResponseDto } from './dto/rating-response.dto';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import { Rating } from './entities/rating.entity';

@ApiTags('Ratings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post()
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Create a new rating for a completed booking' })
  @ApiResponse({ status: 201, description: 'Rating created', type: RatingResponseDto })
  async create(@Body() createRatingDto: CreateRatingDto, @CurrentUser() customer: Partial<User>) {
    const rating = await this.ratingsService.createRating(customer as User, createRatingDto);
    return this.toRatingResponseDto(rating);
  }

  @Get('provider/:providerId')
  @ApiOperation({ summary: 'Get ratings for a provider' })
  @ApiResponse({ status: 200, description: 'List of ratings', type: [RatingResponseDto] })
  async getProviderRatings(@Param('providerId') providerId: string) {
    const ratings = await this.ratingsService.getProviderRatings(providerId);
    return ratings.map((rating) => this.toRatingResponseDto(rating));
  }

  @Get('provider/:providerId/average')
  @ApiOperation({ summary: 'Get average rating for a provider' })
  @ApiResponse({ status: 200, description: 'Average rating', type: Number })
  async getProviderAverage(@Param('providerId') providerId: string) {
    return this.ratingsService.getProviderAverageRating(providerId);
  }

  @Get('booking/:bookingId')
  @ApiOperation({ summary: 'Get rating for a specific booking' })
  @ApiResponse({ status: 200, description: 'Rating details', type: RatingResponseDto })
  async getBookingRating(@Param('bookingId') bookingId: string) {
    const rating = await this.ratingsService.getBookingRating(bookingId);
    if (!rating) {
      throw new NotFoundException('No rating found for this booking');
    }
    return this.toRatingResponseDto(rating);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get rating by ID' })
  @ApiResponse({ status: 200, description: 'Rating details', type: RatingResponseDto })
  async findOne(@Param('id') id: string) {
    const rating = await this.ratingsService.getRatingById(id);
    return this.toRatingResponseDto(rating);
  }

  // Helper to convert Rating entity to RatingResponseDto
  private toRatingResponseDto(rating: Rating): RatingResponseDto {
    return new RatingResponseDto({
      id: rating.id,
      customer: rating.customer,
      provider: rating.provider,
      booking: rating.booking,
      rating: rating.rating,
      comment: rating.comment,
      createdAt: rating.createdAt,
    });
  }
}
