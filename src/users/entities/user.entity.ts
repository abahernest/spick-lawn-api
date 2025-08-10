import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CustomerProfile } from './customer-profile.entity';
import { ServiceProviderProfile } from './service-provider-profile.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { Rating } from '../../ratings/entities/rating.entity';

export enum UserRole {
  CUSTOMER = 'customer',
  PROVIDER = 'provider',
  ADMIN = 'admin',
}

@Entity()
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password?: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.CUSTOMER })
  role: UserRole;

  @OneToOne(() => CustomerProfile, (profile) => profile.user, { cascade: true, eager: true })
  customerProfile?: CustomerProfile;

  @OneToOne(() => ServiceProviderProfile, (profile) => profile.user, { cascade: true, eager: true })
  providerProfile?: ServiceProviderProfile;

  @OneToMany(() => Booking, (booking) => booking.customer)
  bookings: Booking[];

  @OneToMany(() => Booking, (booking) => booking.provider)
  providerBookings: Booking[];

  @OneToMany(() => Rating, (rating) => rating.customer)
  customerRatings: Rating[];

  @OneToMany(() => Rating, (rating) => rating.provider)
  providerRatings: Rating[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
