import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToOne,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { AvailabilitySlot } from './availability-slot.entity';
import { Rating } from '../../ratings/entities/rating.entity';

export enum BookingStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

@Entity()
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, (user) => user.bookings)
  customer: User;

  @ManyToOne(() => User, (user) => user.providerBookings)
  provider: User;

  @Column({ type: 'date' })
  serviceDate: Date;

  @Column({ type: 'time' })
  startTime: string;

  @Column()
  durationMinutes: number;

  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.PENDING })
  status: BookingStattus;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ type: 'text', nullable: true })
  specialInstructions: string;

  @OneToOne(() => Payment, (payment) => payment.booking, { cascade: true })
  @JoinColumn()
  payment: Payment;

  @OneToOne(() => Rating, (rating) => rating.booking)
  rating: Rating;

  @ManyToOne(() => AvailabilitySlot, (slot) => slot.bookings, { nullable: true })
  availabilitySlot: AvailabilitySlot;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Helper methods
  get endTime(): string {
    const [hours, minutes] = this.startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + this.durationMinutes;
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  }
}
