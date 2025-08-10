import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from './entities/user.entity';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserResponseDto } from './dto/user-response.dto';
import { CustomerProfileDto } from './dto/customer-profile.dto';
import { ServiceProviderProfileDto } from './dto/service-provider-profile.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from './entities/user.entity';
import { ForbiddenException } from '../common/exceptions/forbidden.exception';
import { NotFoundException } from '../common/exceptions/not-found.exception';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new user (Admin only)' })
  @ApiResponse({ status: 201, description: 'User created', type: UserResponseDto })
  async create(@Body() createUserDto: CreateUserDto) {
    const user = await this.usersService.create(createUserDto);
    return this.usersService.sanitizeUser(user);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  @ApiResponse({ status: 200, description: 'List of users', type: [UserResponseDto] })
  async findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @Roles()
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 200, description: 'User details', type: UserResponseDto })
  async findOne(@Param('id') id: string, @CurrentUser() currentUser) {
    if (currentUser.role !== UserRole.ADMIN && currentUser.id !== id) {
      throw new ForbiddenException('Access to this resource is forbidden');
    }

    const user = await this.usersService.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.usersService.sanitizeUser(user);
  }

  @Patch(':id')
  @Roles()
  @ApiOperation({ summary: 'Update user information' })
  @ApiResponse({ status: 200, description: 'User updated', type: UserResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() currentUser,
  ) {
    if (currentUser.role !== UserRole.ADMIN && currentUser.id !== id) {
      throw new ForbiddenException('Access to this resource is forbidden');
    }

    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a user (Admin only)' })
  @ApiResponse({ status: 204, description: 'User deleted' })
  async remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }

  @Post(':id/customer-profile')
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Create or update customer profile' })
  @ApiResponse({ status: 201, description: 'Customer profile created/updated' })
  async createCustomerProfile(
    @Param('id') id: string,
    @Body() profileDto: CustomerProfileDto,
    @CurrentUser() currentUser,
  ) {
    if (currentUser.id !== id) {
      throw new ForbiddenException('Access to this resource is forbidden');
    }

    if (currentUser.customerProfile) {
      return this.usersService.updateCustomerProfile(id, profileDto);
    }
    return this.usersService.createCustomerProfile(id, profileDto);
  }

  @Post(':id/provider-profile')
  @Roles(UserRole.PROVIDER)
  @ApiOperation({ summary: 'Create or update service provider profile' })
  @ApiResponse({ status: 201, description: 'Provider profile created/updated' })
  async createProviderProfile(
    @Param('id') id: string,
    @Body() profileDto: ServiceProviderProfileDto,
    @CurrentUser() currentUser,
  ) {
    if (currentUser.id !== id) {
      throw new ForbiddenException('Access to this resource is forbidden');
    }

    if (currentUser.providerProfile) {
      return this.usersService.updateServiceProviderProfile(id, profileDto);
    }
    return this.usersService.createServiceProviderProfile(id, profileDto);
  }

  @Get('me/profile')
  @Roles()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Current user profile', type: UserResponseDto })
  getProfile(@CurrentUser() user) {
    return this.usersService.sanitizeUser(user as User);
  }
}
