import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../../src/auth/auth.service';
import { UsersService } from '../../../src/users/users.service';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { User, UserRole } from '../../../src/users/entities/user.entity';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { RegisterDto } from '../../../src/auth/dto/register.dto';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;

  const mockUser: Partial<User> = {
    id: '1',
    email: 'test@example.com',
    password: 'hashedPassword',
    role: UserRole.CUSTOMER,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            createCustomerProfile: jest.fn(),
            createServiceProviderProfile: jest.fn(),
            sanitizeUser: jest.fn().mockImplementation((user) => ({
              id: user.id,
              email: user.email,
              role: user.role,
            })),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('testToken'),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
  });

  describe('validateUser', () => {
    it('should return user without password when credentials are valid', async () => {
      jest.spyOn(usersService, 'findByEmail').mockResolvedValue(mockUser as User);
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true as never);

      const result = await service.validateUser('test@example.com', 'password');
      expect(result).toEqual({
        id: '1',
        email: 'test@example.com',
        role: 'customer',
      });
    });

    it('should return null when user is not found', async () => {
      jest.spyOn(usersService, 'findByEmail').mockResolvedValue(null);

      const result = await service.validateUser('wrong@example.com', 'password');
      expect(result).toBeNull();
    });

    it('should return null when password is invalid', async () => {
      jest.spyOn(usersService, 'findByEmail').mockResolvedValue(mockUser as User);
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false as never);

      const result = await service.validateUser('test@example.com', 'wrongPassword');
      expect(result).toBeNull();
    });
  });

  describe('login', () => {
    it('should return access token', () => {
      const user = { id: '1', email: 'test@example.com', role: 'customer' } as User;
      const result = service.login(user);

      expect(result).toEqual({ accessToken: 'testToken' });
      expect(jwtService.sign).toHaveBeenCalledWith({
        email: user.email,
        sub: user.id,
        role: user.role,
      });
    });
  });

  describe('register', () => {
    const registerDto: RegisterDto = {
      email: 'new@example.com',
      password: 'Password123',
      role: UserRole.CUSTOMER,
      firstName: 'John',
      lastName: 'Doe',
      address: '123 Main St',
      phone: '+1234567890',
    };

    it('should register a new customer', async () => {
      const createdUser = { id: '2', email: registerDto.email, role: registerDto.role } as User;
      jest.spyOn(usersService, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(usersService, 'create').mockResolvedValue(createdUser);
      jest.spyOn(usersService, 'createCustomerProfile').mockResolvedValue({} as any);
      jest.spyOn(usersService, 'sanitizeUser').mockReturnValue(createdUser);

      const result = await service.register(registerDto);
      expect(result).toEqual(createdUser);
      expect(usersService.create).toHaveBeenCalledWith({
        email: registerDto.email,
        password: expect.any(String), // hashed password
        role: registerDto.role,
      });
      expect(usersService.createCustomerProfile).toHaveBeenCalled();
    });

    // it('should throw error if email already exists', async () => {
    //   jest.spyOn(usersService, 'create').mockResolvedValue({ ...registerDto } as User);
    //   jest.spyOn(usersService, 'findByEmail').mockResolvedValue({ ...registerDto } as User);

    //   await expect(service.register(registerDto)).rejects.toThrow(BadRequestException);
    // });

    it('should register a service provider with provider profile', async () => {
      const providerDto: RegisterDto = {
        ...registerDto,
        role: UserRole.PROVIDER,
        businessName: 'Green Thumb',
        serviceAreas: ['New York'],
        hourlyRate: 25,
      };

      const createdUser = { id: '3', email: providerDto.email, role: providerDto.role } as User;
      jest.spyOn(usersService, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(usersService, 'create').mockResolvedValue(createdUser);
      jest.spyOn(usersService, 'createServiceProviderProfile').mockResolvedValue({} as any);
      jest.spyOn(usersService, 'sanitizeUser').mockReturnValue(createdUser);

      const result = await service.register(providerDto);
      expect(result).toEqual(createdUser);
      expect(usersService.createServiceProviderProfile).toHaveBeenCalled();
    });

    it('should throw error for invalid role', async () => {
      const invalidDto = { ...registerDto, role: 'invalid-role' as UserRole } as RegisterDto;

      jest.spyOn(usersService, 'findByEmail').mockResolvedValue(null);

      await expect(service.register(invalidDto)).rejects.toEqual(
        new BadRequestException('invalid role'),
      );
    });
  });

  describe('verifyPayload', () => {
    it('should return user for valid payload', async () => {
      const payload = { sub: '1', email: 'test@example.com' };
      jest.spyOn(usersService, 'findById').mockResolvedValue(mockUser as User);

      const result = await service.verifyPayload(payload);
      expect(result).toEqual(mockUser);
    });

    it('should throw UnauthorizedException for invalid payload', async () => {
      const payload = { sub: '99', email: 'invalid@example.com' };
      jest.spyOn(usersService, 'findById').mockResolvedValue(null);

      await expect(service.verifyPayload(payload)).rejects.toThrow(UnauthorizedException);
    });
  });
});
