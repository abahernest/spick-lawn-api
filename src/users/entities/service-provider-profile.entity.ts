import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';
import { AvailabilitySlot } from '../../bookings/entities/availability-slot.entity';
import { Rating } from '../../ratings/entities/rating.entity';

@Entity()
export class ServiceProviderProfile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => User, (user) => user.providerProfile, { onDelete: 'CASCADE' })
  @JoinColumn()
  user: User;

  @Column()
  businessName: string;

  @Column('simple-array')
  serviceAreas: string[];

  @Column('decimal', { precision: 10, scale: 2 })
  hourlyRate: number;

  @Column({ default: false })
  isVerified: boolean;

  @Column({ type: 'text', nullable: true })
  description: string;

  @OneToMany(() => AvailabilitySlot, (slot) => slot.provider)
  availabilitySlots: AvailabilitySlot[];

  @OneToMany(() => Rating, (rating) => rating.provider)
  ratings: Rating[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
