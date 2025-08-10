import { Injectable, BadRequestException, NotFoundException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import axios from 'axios';
import * as crypto from 'crypto';
import { Payment } from './entities/payment.entity';
import { BookingStatus } from '../bookings/entities/booking.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { InitializePaymentDto } from './dto/initialize-payment.dto';
import {
  PaystackTransactionInitResponse,
  PaystackWebhookEvent,
  PaystackTransactionVerifyResponse,
} from './interfaces/paystack.interface';
import { ConfigService } from '@nestjs/config';
import { BookingsService } from '../bookings/bookings.service';
import { PaymentStatus } from './entities/payment.entity';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { ForbiddenException } from '../common/exceptions/forbidden.exception';

@Injectable()
export class PaymentsService {
  private readonly paystackSecretKey: string;
  private readonly paystackBaseUrl = 'https://api.paystack.co';

  constructor(
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    private configService: ConfigService,
    private bookingsService: BookingsService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {
    this.paystackSecretKey = this.configService.get('PAYSTACK_SECRET_KEY')!;
  }

  async initializePayment(bookingId: string, initializeDto: InitializePaymentDto, customer: User) {
    const booking = await this.bookingsService.findBookingById(bookingId, customer);

    // Validate booking status
    if (booking.status !== BookingStatus.PENDING) {
      throw new BadRequestException('Booking is not in a payable state');
    }

    // Check for existing payment
    const existingPayment = await this.paymentRepository.findOne({
      where: { booking: { id: bookingId } },
    });
    if (existingPayment && existingPayment.status === PaymentStatus.SUCCESSFUL) {
      throw new BadRequestException('Payment already completed for this booking');
    }

    // Create payment record if doesn't exist
    let payment = existingPayment;
    if (!payment) {
      payment = this.paymentRepository.create({
        customer,
        provider: booking.provider,
        booking,
        amount: booking.price,
        currency: 'NGN',
        status: PaymentStatus.PENDING,
      });
      payment = await this.paymentRepository.save(payment);
    }

    // Initialize Paystack transaction
    try {
      const amountInKobo = Math.round(booking.price * 100);
      const reference = `LAWN-${Date.now()}-${booking.id.slice(0, 8)}`;

      const response = await axios.post<PaystackTransactionInitResponse>(
        `${this.paystackBaseUrl}/transaction/initialize`,
        {
          email: initializeDto.email,
          amount: amountInKobo,
          reference,
          callback_url: initializeDto.callbackUrl,
          metadata: {
            bookingId: booking.id,
            customerId: customer.id,
            paymentId: payment.id,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${this.paystackSecretKey}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (!response.data.status) {
        throw new Error(`Paystack error: ${response.data.message}`);
      }

      // Update payment with Paystack details
      payment.paystackReference = reference;
      payment.paystackAuthorizationUrl = response.data.data.authorization_url;
      await this.paymentRepository.save(payment);

      // Cache the payment ID for reference verification
      await this.cacheManager.set(`payment:ref:${reference}`, payment.id, 3600); // 1 hour

      return {
        authorizationUrl: response.data.data.authorization_url,
        reference: payment.paystackReference,
      };
    } catch (error) {
      payment.status = PaymentStatus.FAILED;
      await this.paymentRepository.save(payment);
      throw new BadRequestException(`Payment initialization failed: ${error.message}`);
    }
  }

  verifyWebhookEvent(payload: any, signature: string): boolean {
    const secret = this.configService.get('PAYSTACK_WEBHOOK_SECRET');
    const hash = crypto.createHmac('sha512', secret).update(JSON.stringify(payload)).digest('hex');

    return hash === signature;
  }

  async handleWebhookEvent(event: PaystackWebhookEvent) {
    try {
      const { reference, metadata } = event.data;
      console.log('metadata', metadata);

      // Verify the payment reference
      const paymentId = await this.cacheManager.get<string>(`payment:ref:${reference}`);
      if (!paymentId) {
        throw new NotFoundException('Payment reference not found');
      }

      // Retrieve payment record
      const payment = await this.paymentRepository.findOne({
        where: { id: paymentId },
        relations: ['booking', 'customer'],
      });

      if (!payment) {
        throw new NotFoundException('Payment record not found');
      }

      // Skip if already processed
      if (payment.status !== PaymentStatus.PENDING) {
        return { status: 'already_processed', paymentId: payment.id };
      }

      // Verify transaction with Paystack
      const verifyResponse = await axios.get<PaystackTransactionVerifyResponse>(
        `${this.paystackBaseUrl}/transaction/verify/${reference}`,
        {
          headers: {
            Authorization: `Bearer ${this.paystackSecretKey}`,
          },
        },
      );

      const transaction = verifyResponse.data.data;

      // Update payment status based on Paystack verification
      if (transaction.status === 'success') {
        payment.status = PaymentStatus.SUCCESSFUL;
        payment.paystackResponse = transaction;
        payment.paystackTransactionId = transaction.id.toString();
        await this.paymentRepository.save(payment);

        // Update booking status
        payment.booking.status = BookingStatus.ACCEPTED;
        // await this.bookingRepository.save(payment.booking);
        await this.bookingsService.updateBooking(
          payment.booking.id,
          {
            status: payment.booking.status,
          },
          payment.customer,
        );

        return { status: 'success', paymentId: payment.id };
      } else {
        payment.status = PaymentStatus.FAILED;
        payment.paystackResponse = transaction;
        await this.paymentRepository.save(payment);
        return { status: 'failed', paymentId: payment.id };
      }
    } catch (error) {
      throw new BadRequestException(`Webhook processing failed: ${error.message}`);
    }
  }

  async verifyPayment(reference: string, user: User): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { paystackReference: reference },
      relations: ['booking'],
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.status !== PaymentStatus.PENDING) {
      return payment;
    }

    try {
      const response = await axios.get<PaystackTransactionVerifyResponse>(
        `${this.paystackBaseUrl}/transaction/verify/${reference}`,
        {
          headers: {
            Authorization: `Bearer ${this.paystackSecretKey}`,
          },
        },
      );

      const transaction = response.data.data;

      if (transaction.status === 'success') {
        payment.status = PaymentStatus.SUCCESSFUL;
        payment.paystackResponse = transaction;
        payment.paystackTransactionId = transaction.id.toString();
        await this.paymentRepository.save(payment);

        // Update booking status
        payment.booking.status = BookingStatus.ACCEPTED;
        await this.bookingsService.updateBooking(
          payment.booking.id,
          { status: payment.booking.status },
          user,
        );
      } else if (payment.status === PaymentStatus.PENDING) {
        payment.status = PaymentStatus.FAILED;
        payment.paystackResponse = transaction;
        await this.paymentRepository.save(payment);
      }

      return payment;
    } catch (error) {
      throw new BadRequestException(`Payment verification failed: ${error.message}`);
    }
  }

  async getPaymentById(id: string, user: User): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { id },
      relations: ['customer', 'provider', 'booking'],
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    // Authorization: Only customer, provider, or admin can view
    if (
      user.role !== UserRole.ADMIN &&
      user.id !== payment.customer.id &&
      user.id !== payment.provider.id
    ) {
      throw new ForbiddenException('Access to this resource is forbidden');
    }

    return payment;
  }
}
