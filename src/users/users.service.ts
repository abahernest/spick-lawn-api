import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CustomerProfile } from './entities/customer-profile.entity';
import { ServiceProviderProfile } from './entities/service-provider-profile.entity';
import { CustomerProfileDto } from './dto/customer-profile.dto';
import { ServiceProviderProfileDto } from './dto/service-provider-profile.dto';
import { UserRole } from './entities/user.entity';
import { UserResponseDto } from './dto/user-response.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(CustomerProfile)
    private customerProfileRepository: Repository<CustomerProfile>,
    @InjectRepository(ServiceProviderProfile)
    private providerProfileRepository: Repository<ServiceProviderProfile>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    const existingUser = await this.findByEmail(createUserDto.email);
    if (existingUser) {
      throw new ConflictException('Email already in use');
    }

    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);
    const user = this.usersRepository.create({
      email: createUserDto.email,
      password: hashedPassword,
      role: createUserDto.role,
    });

    return this.usersRepository.save(user);
  }

  async findAll(): Promise<UserResponseDto[]> {
    const users = await this.usersRepository.find({
      relations: ['customerProfile', 'providerProfile'],
    });
    return users.map((user) => this.sanitizeUser(user));
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { id },
      relations: ['customerProfile', 'providerProfile'],
    });
  }

  async findByEmail(email: string, includePassword = false): Promise<User | null> {
    const user = await this.usersRepository.findOne({
      where: { email },
      relations: ['customerProfile', 'providerProfile'],
    });

    if (!user) return null;

    if (!includePassword) {
      user.password = '';
    }

    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<UserResponseDto> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existingUser = await this.findByEmail(updateUserDto.email);
      if (existingUser && existingUser.id !== id) {
        throw new ConflictException('Email already in use');
      }
      user.email = updateUserDto.email;
    }

    if (updateUserDto.password) {
      user.password = await bcrypt.hash(updateUserDto.password, 10);
    }

    await this.usersRepository.save(user);
    return this.sanitizeUser(user);
  }

  async remove(id: string): Promise<void> {
    const result = await this.usersRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException('User not found');
    }
  }

  async createCustomerProfile(
    userId: string,
    profileDto: CustomerProfileDto,
  ): Promise<CustomerProfile> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role !== UserRole.CUSTOMER) {
      throw new ForbiddenException('Only customers can have customer profiles');
    }

    if (user.customerProfile) {
      throw new ConflictException('Customer profile already exists');
    }

    const profile = this.customerProfileRepository.create(profileDto);
    profile.user = user;
    await this.customerProfileRepository.save(profile);

    user.customerProfile = profile;
    await this.usersRepository.save(user);

    return profile;
  }

  async updateCustomerProfile(
    userId: string,
    profileDto: CustomerProfileDto,
  ): Promise<CustomerProfile> {
    const user = await this.findById(userId);
    if (!user || !user.customerProfile) {
      throw new NotFoundException('Customer profile not found');
    }

    const profile = await this.customerProfileRepository.preload({
      id: user.customerProfile.id,
      ...profileDto,
    });
    if (!profile) {
      throw new NotFoundException('Customer profile not found');
    }

    return this.customerProfileRepository.save(profile);
  }

  async createServiceProviderProfile(
    userId: string,
    profileDto: ServiceProviderProfileDto,
  ): Promise<ServiceProviderProfile> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role !== UserRole.PROVIDER) {
      throw new ForbiddenException('Only providers can have service provider profiles');
    }

    if (user.providerProfile) {
      throw new ConflictException('Service provider profile already exists');
    }

    const profile = this.providerProfileRepository.create(profileDto);
    profile.user = user;
    await this.providerProfileRepository.save(profile);

    user.providerProfile = profile;
    await this.usersRepository.save(user);

    return profile;
  }

  async updateServiceProviderProfile(
    userId: string,
    profileDto: ServiceProviderProfileDto,
  ): Promise<ServiceProviderProfile> {
    const user = await this.findById(userId);
    if (!user || !user.providerProfile) {
      throw new NotFoundException('Service provider profile not found');
    }

    const profile = await this.providerProfileRepository.preload({
      id: user.providerProfile.id,
      ...profileDto,
    });
    if (!profile) {
      throw new NotFoundException('Service provider profile not found');
    }

    return this.providerProfileRepository.save(profile);
  }

  sanitizeUser(user: User): UserResponseDto {
    const sanitized: Partial<User> = { ...user };
    delete sanitized.password;

    // Convert to response DTO
    return new UserResponseDto({
      id: user.id,
      email: user.email,
      role: user.role,
      customerProfile: user.customerProfile
        ? {
            id: user.customerProfile.id,
            firstName: user.customerProfile.firstName,
            lastName: user.customerProfile.lastName,
            address: user.customerProfile.address,
            phone: user.customerProfile.phone,
            additionalInfo: user.customerProfile.additionalInfo,
            createdAt: user.customerProfile.createdAt,
          }
        : undefined,
      providerProfile: user.providerProfile
        ? {
            id: user.providerProfile.id,
            businessName: user.providerProfile.businessName,
            serviceAreas: user.providerProfile.serviceAreas,
            hourlyRate: user.providerProfile.hourlyRate,
            description: user.providerProfile.description,
            isVerified: user.providerProfile.isVerified,
            createdAt: user.providerProfile.createdAt,
          }
        : undefined,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }
}
