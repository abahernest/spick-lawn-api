import { Test, TestingModule } from '@nestjs/testing';
import { BookingsService } from '../../../src/bookings/bookings.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Booking } from '../../../src/bookings/entities/booking.entity';
import { AvailabilitySlot } from '../../../src/bookings/entities/availability-slot.entity';
import { UsersService } from '../../../src/users/users.service';
import { User } from '../../../src/users/entities/user.entity';
import { Repository } from 'typeorm';

describe('BookingsService', () => {
  let service: BookingsService;
  let bookingRepository: Repository<Booking>;
  let availabilityRepository: Repository<AvailabilitySlot>;
  let usersService: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: getRepositoryToken(Booking),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            count: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(AvailabilitySlot),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    bookingRepository = module.get(getRepositoryToken(Booking));
    availabilityRepository = module.get(getRepositoryToken(AvailabilitySlot));
    usersService = module.get<UsersService>(UsersService);
  });

  it('should create a booking when provider is available', async () => {
    const customer = { id: '1' } as User;
    const provider = {
      id: '2',
      providerProfile: { hourlyRate: 25 },
    } as User;
    const createDto = {
      providerId: '2',
      serviceDate: new Date('2023-12-25'),
      startTime: '09:00',
      durationMinutes: 120,
    };

    jest.spyOn(usersService, 'findById').mockResolvedValue(provider);
    jest.spyOn(service, 'isProviderAvailable').mockResolvedValue(true);
    jest.spyOn(bookingRepository, 'create').mockImplementation((entity) => entity as Booking);
    jest.spyOn(bookingRepository, 'save').mockResolvedValue({
      id: '1',
      ...createDto,
      customer,
      provider,
      price: 50,
      status: 'pending',
    } as Booking);

    const result = await service.createBooking(customer, createDto);
    expect(result).toHaveProperty('id', '1');
    expect(result.price).toBe(50);
  });

  it('should throw error when provider is not available', async () => {
    const customer = { id: '1' } as User;
    const provider = {
      id: '2',
      providerProfile: { hourlyRate: 25 },
    } as User;
    const createDto = {
      providerId: '2',
      serviceDate: new Date('2023-12-25'),
      startTime: '09:00',
      durationMinutes: 120,
    };

    jest.spyOn(usersService, 'findById').mockResolvedValue(provider);
    jest.spyOn(service, 'isProviderAvailable').mockResolvedValue(false);

    await expect(service.createBooking(customer, createDto)).rejects.toThrow(
      'Provider is not available at the requested time',
    );
  });
});
