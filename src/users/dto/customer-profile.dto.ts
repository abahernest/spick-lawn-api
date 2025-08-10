import { ApiProperty } from '@nestjs/swagger';

export class CustomerProfileDto {
  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  address: string;

  @ApiProperty()
  phone: string;

  @ApiProperty({ required: false })
  additionalInfo?: string;
}

export class CustomerProfileResponseDto extends CustomerProfileDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;
}
