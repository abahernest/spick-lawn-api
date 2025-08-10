import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual, LessThanOrEqual, Not } from 'typeorm';
import { Booking } from './entities/booking.entity';
import { AvailabilitySlot } from './entities/availability-slot.entity';
import { CreateBookingDto } from './dto/create-booking.dto';
import { User, UserRole } from '../users/entities/user.entity';
import { BookingStatus } from './entities/booking.entity';
import { DayOfWeek } from './entities/availability-slot.entity';
import { UsersService } from '../users/users.service';
import dayjs from 'dayjs';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { CreateAvailabilitySlotDto, UpdateAvailabilitySlotDto } from './dto/availability-slot.dto';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    @InjectRepository(AvailabilitySlot)
    private availabilityRepository: Repository<AvailabilitySlot>,
    private usersService: UsersService,
  ) {}

  async createBooking(customer: User, createBookingDto: CreateBookingDto) {
    const provider = await this.usersService.findById(createBookingDto.providerId);
    if (!provider || provider.role !== UserRole.PROVIDER) {
      throw new NotFoundException('Service provider not found');
    }

    // Calculate end time
    // const startDateTime = new Date(
    //   `${createBookingDto.serviceDate.toDateString()}T${createBookingDto.startTime}`,
    // );
    // const endDateTime = new Date(
    //   startDateTime.getTime() + createBookingDto.durationMinutes * 60000,
    // );

    // Check provider availability
    const isAvailable = await this.isProviderAvailable(
      provider.id,
      createBookingDto.serviceDate,
      createBookingDto.startTime,
      createBookingDto.durationMinutes,
    );

    if (!isAvailable) {
      throw new BadRequestException('Provider is not available at the requested time');
    }

    // Calculate price
    const hourlyRate = provider.providerProfile!.hourlyRate;
    const price = hourlyRate * (createBookingDto.durationMinutes / 60);

    // Create booking
    const booking = this.bookingRepository.create({
      ...createBookingDto,
      customer,
      provider,
      price,
      status: BookingStatus.PENDING,
    });

    return this.bookingRepository.save(booking);
  }

  async updateBooking(id: string, updateDto: UpdateBookingDto, user: User) {
    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['customer', 'provider'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Authorization: Only customer, provider, or admin can update
    if (
      user.role !== UserRole.ADMIN &&
      user.id !== booking.customer.id &&
      user.id !== booking.provider.id
    ) {
      throw new ForbiddenException('You are not authorized to update this booking');
    }

    // Status transition validation
    if (updateDto.status) {
      this.validateStatusTransition(booking.status, updateDto.status, user);
    }

    // Update booking
    Object.assign(booking, updateDto);
    return this.bookingRepository.save(booking);
  }

  private validateStatusTransition(
    currentStatus: BookingStatus,
    newStatus: BookingStatus,
    user: User,
  ) {
    const validTransitions: Record<BookingStatus, BookingStatus[]> = {
      [BookingStatus.PENDING]: [
        BookingStatus.ACCEPTED,
        BookingStatus.DECLINED,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.ACCEPTED]: [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
      [BookingStatus.DECLINED]: [],
      [BookingStatus.COMPLETED]: [],
      [BookingStatus.CANCELLED]: [],
    };

    // Only providers can accept/decline pending bookings
    if (
      [BookingStatus.ACCEPTED, BookingStatus.DECLINED].includes(newStatus) &&
      user.role !== UserRole.PROVIDER
    ) {
      throw new ForbiddenException('Only providers can accept or decline bookings');
    }

    // Only customers can cancel pending bookings
    if (newStatus === BookingStatus.CANCELLED && user.role !== UserRole.CUSTOMER) {
      throw new ForbiddenException('Only customers can cancel bookings');
    }

    // Only providers can mark as completed
    if (newStatus === BookingStatus.COMPLETED && user.role !== UserRole.PROVIDER) {
      throw new ForbiddenException('Only providers can mark bookings as completed');
    }

    if (!validTransitions[currentStatus].includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition from ${currentStatus} to ${newStatus}`,
      );
    }
  }

  async isProviderAvailable(
    providerId: string,
    serviceDate: Date,
    startTime: string,
    durationMinutes: number,
  ): Promise<boolean> {
    // Get day of week
    const bookingDate = dayjs(serviceDate);
    const dayOfWeek = bookingDate.day() as DayOfWeek;

    // Calculate end time
    const start = new Date(`${bookingDate.format('YYYY-MM-DD')}T${startTime}`);
    const end = new Date(start.getTime() + durationMinutes * 60000);

    // Check availability slot
    const slot = await this.availabilityRepository.findOne({
      where: {
        provider: { id: providerId },
        dayOfWeek,
        isAvailable: true,
        startTime: LessThanOrEqual(startTime),
        endTime: MoreThanOrEqual(end.toTimeString().slice(0, 5)),
      },
    });

    if (!slot) return false;

    // Check for overlapping bookings
    const overlappingBookings = await this.bookingRepository.count({
      where: {
        provider: { id: providerId },
        serviceDate,
        status: Not(BookingStatus.DECLINED),
        startTime: Between(startTime, end.toTimeString().slice(0, 5)),
      },
    });

    return overlappingBookings === 0;
  }

  async createAvailabilitySlot(provider: User, createDto: CreateAvailabilitySlotDto) {
    const slot = this.availabilityRepository.create({
      ...createDto,
      provider,
    });
    return this.availabilityRepository.save(slot);
  }

  async updateAvailabilitySlot(id: string, updateDto: UpdateAvailabilitySlotDto, provider: User) {
    const slot = await this.availabilityRepository.findOne({
      where: { id, provider: { id: provider.id } },
    });

    if (!slot) {
      throw new NotFoundException('Availability slot not found');
    }

    Object.assign(slot, updateDto);
    return this.availabilityRepository.save(slot);
  }

  async deleteAvailabilitySlot(id: string, provider: User) {
    const result = await this.availabilityRepository.delete({
      id,
      provider: { id: provider.id },
    });

    if (result.affected === 0) {
      throw new NotFoundException('Availability slot not found');
    }
  }

  async findProviderAvailability(providerId: string) {
    return this.availabilityRepository.find({
      where: { provider: { id: providerId } },
      order: { dayOfWeek: 'ASC', startTime: 'ASC' },
    });
  }

  async findCustomerBookings(customerId: string) {
    return this.bookingRepository.find({
      where: { customer: { id: customerId } },
      relations: ['provider', 'provider.providerProfile', 'payment'],
      order: { serviceDate: 'DESC', startTime: 'DESC' },
    });
  }

  async findProviderBookings(providerId: string) {
    return this.bookingRepository.find({
      where: { provider: { id: providerId } },
      relations: ['customer', 'customer.customerProfile', 'payment'],
      order: { serviceDate: 'DESC', startTime: 'DESC' },
    });
  }

  async findBookingById(id: string, user: User) {
    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['customer', 'provider', 'payment', 'availabilitySlot'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Authorization: Only customer, provider, or admin can view
    if (
      user.role !== UserRole.ADMIN &&
      user.id !== booking.customer.id &&
      user.id !== booking.provider.id
    ) {
      throw new ForbiddenException('You are not authorized to view this booking');
    }

    return booking;
  }
}
