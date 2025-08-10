/* eslint-disable prettier/prettier */
import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Patch,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { CreateAvailabilitySlotDto } from './dto/availability-slot.dto';
import { UpdateAvailabilitySlotDto } from './dto/availability-slot.dto';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BookingResponseDto } from './dto/booking-response.dto';
import { AvailabilitySlotResponseDto } from './dto/availability-slot.dto';
import { Booking } from './entities/booking.entity';
import { AvailabilitySlot } from './entities/availability-slot.entity';

@ApiTags('Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Create a new booking' })
  @ApiResponse({ status: 201, description: 'Booking created', type: BookingResponseDto })
  async create(@Body() createBookingDto: CreateBookingDto, @CurrentUser() customer: Partial<User>) {
    const booking = await this.bookingsService.createBooking(customer as User, createBookingDto);
    return this.toBookingResponseDto(booking);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a booking' })
  @ApiResponse({ status: 200, description: 'Booking updated', type: BookingResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateBookingDto: UpdateBookingDto,
    @CurrentUser() user: User,
  ) {
    const booking = await this.bookingsService.updateBooking(id, updateBookingDto, user);
    return this.toBookingResponseDto(booking);
  }

  @Get('my-bookings')
  @ApiOperation({ summary: 'Get current user bookings' })
  @ApiResponse({ status: 200, description: 'List of bookings', type: [BookingResponseDto] })
  async getMyBookings(@CurrentUser() user: Partial<User>) {
    let bookings: Booking[];
    if (user.role === UserRole.CUSTOMER) {
      bookings = await this.bookingsService.findCustomerBookings(user.id!);
    } else {
      bookings = await this.bookingsService.findProviderBookings(user.id!);
    }
    return bookings.map((booking) => this.toBookingResponseDto(booking));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get booking by ID' })
  @ApiResponse({ status: 200, description: 'Booking details', type: BookingResponseDto })
  async findOne(@Param('id') id: string, @CurrentUser() user: Partial<User>) {
    const booking = await this.bookingsService.findBookingById(id, user as User);
    return this.toBookingResponseDto(booking);
  }

  @Post('availability')
  @Roles(UserRole.PROVIDER)
  @ApiOperation({ summary: 'Create availability slot (Provider only)' })
  @ApiResponse({
    status: 201,
    description: 'Availability slot created',
    type: AvailabilitySlotResponseDto,
  })
  async createAvailability(
    @Body() createDto: CreateAvailabilitySlotDto,
    @CurrentUser() provider: Partial<User>,
  ) {
    const slot = await this.bookingsService.createAvailabilitySlot(provider as User, createDto);
    return this.toAvailabilityResponseDto(slot);
  }

  @Patch('availability/:id')
  @Roles(UserRole.PROVIDER)
  @ApiOperation({ summary: 'Update availability slot (Provider only)' })
  @ApiResponse({
    status: 200,
    description: 'Availability slot updated',
    type: AvailabilitySlotResponseDto,
  })
  async updateAvailability(
    @Param('id') id: string,
    @Body() updateDto: UpdateAvailabilitySlotDto,
    @CurrentUser() provider: Partial<User>,
  ) {
    const slot = await this.bookingsService.updateAvailabilitySlot(id, updateDto, provider as User);
    return this.toAvailabilityResponseDto(slot);
  }

  @Delete('availability/:id')
  @Roles(UserRole.PROVIDER)
  @ApiOperation({ summary: 'Delete availability slot (Provider only)' })
  @ApiResponse({ status: 204, description: 'Availability slot deleted' })
  async deleteAvailability(@Param('id') id: string, @CurrentUser() provider: Partial<User>) {
    await this.bookingsService.deleteAvailabilitySlot(id, provider as User);
  }

  @Get('availability/my-slots')
  @Roles(UserRole.PROVIDER)
  @ApiOperation({ summary: 'Get my availability slots (Provider only)' })
  @ApiResponse({
    status: 200,
    description: 'List of availability slots',
    type: [AvailabilitySlotResponseDto],
  })
  async getMyAvailability(@CurrentUser() provider: Partial<User>) {
    const slots = await this.bookingsService.findProviderAvailability(provider.id!);
    return slots.map((slot) => this.toAvailabilityResponseDto(slot));
  }

  @Get('availability/provider/:providerId')
  @ApiOperation({ summary: 'Get provider availability slots' })
  @ApiResponse({
    status: 200,
    description: 'List of availability slots',
    type: [AvailabilitySlotResponseDto],
  })
  async getProviderAvailability(@Param('providerId') providerId: string) {
    const slots = await this.bookingsService.findProviderAvailability(providerId);
    return slots.map((slot) => this.toAvailabilityResponseDto(slot));
  }

  // Helper methods to convert entities to DTOs
  private toBookingResponseDto(booking: Booking): BookingResponseDto {
    return new BookingResponseDto({
      id: booking.id,
      customer: booking.customer,
      provider: booking.provider,
      serviceDate: booking.serviceDate,
      startTime: booking.startTime,
      durationMinutes: booking.durationMinutes,
      endTime: booking.endTime,
      status: booking.status,
      price: booking.price,
      specialInstructions: booking.specialInstructions,
      payment: booking.payment,
      availabilitySlot: booking.availabilitySlot,
      rating: booking.rating,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    });
  }

  private toAvailabilityResponseDto(slot: AvailabilitySlot): AvailabilitySlotResponseDto {
    return new AvailabilitySlotResponseDto({
      id: slot.id,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      isAvailable: slot.isAvailable,
      createdAt: slot.createdAt,
    });
  }
}
