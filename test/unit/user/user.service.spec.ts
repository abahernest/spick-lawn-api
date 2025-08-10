import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from '../../../src/users/users.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../../src/users/entities/user.entity';
import { CustomerProfile } from '../../../src/users/entities/customer-profile.entity';
import { ServiceProviderProfile } from '../../../src/users/entities/service-provider-profile.entity';
import { Repository } from 'typeorm';
import { UserRole } from '../../../src/users/entities/user.entity';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CustomerProfileDto } from '../../../src/users/dto/customer-profile.dto';

describe('UsersService', () => {
  let service: UsersService;
  let userRepo: Repository<User>;
  let customerProfileRepo: Repository<CustomerProfile>;
  let providerProfileRepo: Repository<ServiceProviderProfile>;

  const mockUser: Partial<User> = {
    id: '1',
    email: 'test@example.com',
    password: 'hashedPassword',
    role: UserRole.CUSTOMER,
  };

  const mockCustomerProfile: Partial<CustomerProfile> = {
    id: '1',
    firstName: 'John',
    lastName: 'Doe',
    address: '123 Main St',
    phone: '+1234567890',
  };

  const mockProviderProfile: Partial<ServiceProviderProfile> = {
    id: '1',
    businessName: 'Green Thumb',
    serviceAreas: ['New York'],
    hourlyRate: 25,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
            preload: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(CustomerProfile),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            preload: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(ServiceProviderProfile),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            preload: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    userRepo = module.get(getRepositoryToken(User));
    customerProfileRepo = module.get(getRepositoryToken(CustomerProfile));
    providerProfileRepo = module.get(getRepositoryToken(ServiceProviderProfile));
  });

  describe('create', () => {
    it('should create a new user', async () => {
      const createUserDto = {
        email: 'new@example.com',
        password: 'Password123',
        role: UserRole.CUSTOMER,
      };

      const newUser = { id: '2', ...createUserDto } as User;

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(null);
      jest.spyOn(userRepo, 'create').mockReturnValue(newUser);
      jest.spyOn(userRepo, 'save').mockResolvedValue(newUser);

      const result = await service.create(createUserDto);
      expect(result).toEqual(newUser);
      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: createUserDto.email,
        }),
      );
    });

    it('should throw ConflictException for duplicate email', async () => {
      const createUserDto = {
        email: 'duplicate@example.com',
        password: 'Password123',
        role: UserRole.CUSTOMER,
      };
      const tempReturnUser = { ...createUserDto } as User;

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(tempReturnUser);

      await expect(service.create(createUserDto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('should return user by ID', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser as User);

      const result = await service.findById('1');
      expect(result).toEqual(mockUser as User);
    });

    it('should return null for non-existent user', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(null);

      const result = await service.findById('999');
      expect(result).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should return user by email', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser as User);

      const result = await service.findByEmail('test@example.com');
      expect(result).toEqual(mockUser as User);
    });

    it('should return null for non-existent email', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(null);

      const result = await service.findByEmail('nonexistent@example.com');
      expect(result).toBeNull();
    });

    it('should include password when requested', async () => {
      const userWithPassword = { ...mockUser, password: 'hashedPassword' };
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(userWithPassword as User);

      const result = await service.findByEmail('test@example.com', true);
      expect(result?.password).toBeDefined();
    });
  });

  describe('update', () => {
    it('should update user email', async () => {
      const updateDto = { email: 'updated@example.com' };
      const updatedUser = { ...mockUser, email: 'updated@example.com' } as User;

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser as User);
      jest.spyOn(userRepo, 'preload').mockResolvedValue(updatedUser);
      jest.spyOn(userRepo, 'save').mockResolvedValue(updatedUser);

      const result = await service.update('1', updateDto);
      expect(result.email).toBe('updated@example.com');
    });

    it('should update user password', async () => {
      const updateDto = { password: 'newPassword123' };
      const updatedUser = { ...mockUser, password: 'newHashedPassword' } as User;

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser as User);
      jest.spyOn(userRepo, 'preload').mockResolvedValue(updatedUser);
      jest.spyOn(userRepo, 'save').mockResolvedValue(updatedUser);

      const result = await service.update('1', updateDto);
      expect(result).toBeDefined();
    });

    it('should throw ConflictException for duplicate email', async () => {
      const updateDto = { email: 'duplicate@example.com' };

      jest
        .spyOn(userRepo, 'findOne')
        .mockResolvedValueOnce(mockUser as User) // Existing user
        .mockResolvedValueOnce({ id: '2', email: 'duplicate@example.com' } as User); // Duplicate check

      await expect(service.update('1', updateDto)).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException for non-existent user', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(null);

      await expect(service.update('999', {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('profile management', () => {
    it('should create customer profile', async () => {
      const user = { ...mockUser, role: UserRole.CUSTOMER } as User;
      const profileDto = {
        firstName: 'John',
        lastName: 'Doe',
        address: '123 Main St',
        phone: '+1234567890',
      };

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(user);
      jest
        .spyOn(customerProfileRepo, 'create')
        .mockReturnValue(mockCustomerProfile as CustomerProfile);
      jest
        .spyOn(customerProfileRepo, 'save')
        .mockResolvedValue(mockCustomerProfile as CustomerProfile);
      jest.spyOn(userRepo, 'save').mockResolvedValue({
        ...user,
        customerProfile: mockCustomerProfile,
      } as User);

      const result = await service.createCustomerProfile('1', profileDto);
      expect(result).toEqual(mockCustomerProfile);
    });

    it('should throw ForbiddenException when creating customer profile for provider', async () => {
      const user = { ...mockUser, role: UserRole.PROVIDER } as User;
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(user);

      await expect(service.createCustomerProfile('1', {} as any)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should update customer profile', async () => {
      const user = {
        ...mockUser,
        role: UserRole.CUSTOMER,
        customerProfile: mockCustomerProfile,
      } as User;

      const updateDto = { firstName: 'Updated' } as CustomerProfileDto;
      const updatedProfile = { ...mockCustomerProfile, firstName: 'Updated' } as CustomerProfile;

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(user);
      jest.spyOn(customerProfileRepo, 'preload').mockResolvedValue(updatedProfile);
      jest.spyOn(customerProfileRepo, 'save').mockResolvedValue(updatedProfile);

      const result = await service.updateCustomerProfile('1', updateDto);
      expect(result.firstName).toBe('Updated');
    });

    it('should create provider profile', async () => {
      const user = { ...mockUser, role: UserRole.PROVIDER } as User;
      const profileDto = {
        businessName: 'Green Thumb',
        serviceAreas: ['New York'],
        hourlyRate: 25,
      };

      jest.spyOn(userRepo, 'findOne').mockResolvedValue(user);
      jest
        .spyOn(providerProfileRepo, 'create')
        .mockReturnValue(mockProviderProfile as ServiceProviderProfile);
      jest
        .spyOn(providerProfileRepo, 'save')
        .mockResolvedValue(mockProviderProfile as ServiceProviderProfile);
      jest.spyOn(userRepo, 'save').mockResolvedValue({
        ...user,
        providerProfile: mockProviderProfile,
      } as User);

      const result = await service.createServiceProviderProfile('1', profileDto);
      expect(result).toEqual(mockProviderProfile);
    });

    it('should throw ForbiddenException when creating provider profile for customer', async () => {
      const user = { ...mockUser, role: UserRole.CUSTOMER } as User;
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(user);

      await expect(service.createServiceProviderProfile('1', {} as any)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('sanitizeUser', () => {
    it('should remove password from user', () => {
      const user = {
        id: '1',
        email: 'test@example.com',
        password: 'secret',
        role: UserRole.CUSTOMER,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as User;

      const result = service.sanitizeUser(user);
      expect(result['password']).toBeFalsy();
    });

    it('should include customer profile', () => {
      const user = {
        ...mockUser,
        customerProfile: mockCustomerProfile,
      } as User;

      const result = service.sanitizeUser(user);
      expect(result.customerProfile).toBeDefined();
      expect(result.customerProfile?.id).toBe('1');
    });

    it('should include provider profile', () => {
      const user = {
        ...mockUser,
        providerProfile: mockProviderProfile,
      } as User;

      const result = service.sanitizeUser(user);
      expect(result.providerProfile).toBeDefined();
      expect(result.providerProfile?.id).toBe('1');
    });
  });
});
