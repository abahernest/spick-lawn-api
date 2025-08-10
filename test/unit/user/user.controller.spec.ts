import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from '../../../src/users/users.controller';
import { UsersService } from '../../../src/users/users.service';
import { UserRole, User } from '../../../src/users/entities/user.entity';
import { UserResponseDto } from '../../../src/users/dto/user-response.dto';
import { ForbiddenException } from '@nestjs/common';
import { JwtAuthGuard } from '../../../src/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../src/auth/guards/roles.guard';
import { CustomerProfile } from '../../../src/users/entities/customer-profile.entity';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: UsersService;

  const mockUser: UserResponseDto = {
    id: '1',
    email: 'test@example.com',
    role: UserRole.CUSTOMER,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAdminUser: UserResponseDto = {
    ...mockUser,
    role: UserRole.ADMIN,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
            createCustomerProfile: jest.fn(),
            createServiceProviderProfile: jest.fn(),
            updateCustomerProfile: jest.fn(),
            updateServiceProviderProfile: jest.fn(),
            sanitizeUser: jest.fn().mockReturnValue(mockUser),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
    usersService = module.get<UsersService>(UsersService);
  });

  describe('getAllUsers', () => {
    it('should return all users (admin only)', async () => {
      jest.spyOn(usersService, 'findAll').mockResolvedValue([mockUser, mockAdminUser] as any);

      const result = await controller.findAll();
      expect(result).toHaveLength(2);
      expect(usersService.findAll).toHaveBeenCalled();
    });
  });

  describe('getUser', () => {
    it('should return user by ID', async () => {
      jest.spyOn(usersService, 'findById').mockResolvedValue(mockUser as any);

      const result = await controller.findOne('1', mockUser as any);
      expect(result).toEqual(mockUser);
    });

    it('should throw ForbiddenException when accessing another user', async () => {
      const currentUser = { ...mockUser, id: '2' } as User;

      await expect(controller.findOne('1', currentUser)).rejects.toEqual(
        new ForbiddenException('Access to this resource is forbidden'),
      );
    });

    it('should allow admin to access any user', async () => {
      jest.spyOn(usersService, 'findById').mockResolvedValue(mockUser as any);

      const result = await controller.findOne('1', mockAdminUser as any);
      expect(result).toEqual(mockUser);
    });
  });

  describe('updateUser', () => {
    it('should update own user', async () => {
      const updateDto = { email: 'updated@example.com' };
      jest.spyOn(usersService, 'update').mockResolvedValue({ ...mockUser, ...updateDto });

      const result = await controller.update('1', updateDto, mockUser as any);
      expect(result.email).toBe('updated@example.com');
    });

    it('should throw ForbiddenException when updating another user', async () => {
      const currentUser = { ...mockUser, id: '2' } as User;

      await expect(controller.update('1', {}, currentUser)).rejects.toEqual(
        new ForbiddenException('Access to this resource is forbidden'),
      );
    });
  });

  describe('deleteUser', () => {
    it('should delete user (admin only)', async () => {
      jest.spyOn(usersService, 'remove').mockResolvedValue(undefined);

      await controller.remove('1');
      expect(usersService.remove).toHaveBeenCalledWith('1');
    });
  });

  describe('profile management', () => {
    it('should create customer profile', async () => {
      const profileDto = {
        firstName: 'John',
        lastName: 'Doe',
        address: '123 Main St',
        phone: '+1234567890',
      };

      jest.spyOn(usersService, 'createCustomerProfile').mockResolvedValue(profileDto as any);

      const result = await controller.createCustomerProfile('1', profileDto, mockUser as any);
      expect(result).toEqual(profileDto);
    });

    it('should create provider profile', async () => {
      const profileDto = {
        businessName: 'Green Thumb',
        serviceAreas: ['New York'],
        hourlyRate: 25,
      };

      const providerUser = { ...mockUser, role: UserRole.PROVIDER } as User;

      jest.spyOn(usersService, 'createServiceProviderProfile').mockResolvedValue(profileDto as any);

      const result = await controller.createProviderProfile('1', profileDto, providerUser);
      expect(result).toEqual(profileDto);
    });

    it('should throw ForbiddenException when creating profile for another user', async () => {
      const currentUser = { ...mockUser, id: '2' } as User;

      await expect(
        controller.createCustomerProfile('1', {} as CustomerProfile, currentUser),
      ).rejects.toEqual(new ForbiddenException('Access to this resource is forbidden'));
    });
  });

  describe('getProfile', () => {
    it('should return current user profile', () => {
      const result = controller.getProfile(mockUser as any);
      expect(result).toEqual(mockUser);
    });
  });
});
