import { Controller, Post, Body, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { InitializePaymentDto } from './dto/initialize-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import type { Request, Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { Payment } from './entities/payment.entity';

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('initialize/:bookingId')
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Initialize payment for a booking' })
  @ApiResponse({ status: 200, description: 'Payment initialized', type: PaymentResponseDto })
  async initialize(
    @Param('bookingId') bookingId: string,
    @Body() initializeDto: InitializePaymentDto,
    @CurrentUser() customer: Partial<User>,
  ) {
    const result = await this.paymentsService.initializePayment(
      bookingId,
      initializeDto,
      customer as User,
    );
    return result;
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Handle Paystack webhook events' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async handleWebhook(@Req() req: Request, @Res() res: Response) {
    const signature = req.headers['x-paystack-signature'] as string;
    if (!signature) {
      return res.status(400).send('Missing signature');
    }

    try {
      const isValid = this.paymentsService.verifyWebhookEvent(req.body, signature);
      if (!isValid) {
        return res.status(401).send('Invalid signature');
      }

      const result = await this.paymentsService.handleWebhookEvent(req.body);
      return res.status(200).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }

  @Get('verify/:reference')
  @ApiOperation({ summary: 'Verify payment status' })
  @ApiResponse({ status: 200, description: 'Payment status', type: PaymentResponseDto })
  async verifyPayment(@Param('reference') reference: string, @CurrentUser() user: Partial<User>) {
    const payment = await this.paymentsService.verifyPayment(reference, user as User);
    return this.toPaymentResponseDto(payment);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment by ID' })
  @ApiResponse({ status: 200, description: 'Payment details', type: PaymentResponseDto })
  async getPayment(@Param('id') id: string, @CurrentUser() user: Partial<User>) {
    const payment = await this.paymentsService.getPaymentById(id, user as User);
    return this.toPaymentResponseDto(payment);
  }

  // Helper to convert Payment entity to PaymentResponseDto
  private toPaymentResponseDto(payment: Payment): PaymentResponseDto {
    return new PaymentResponseDto({
      id: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      paystackReference: payment.paystackReference,
      paystackAuthorizationUrl: payment.paystackAuthorizationUrl,
      booking: payment.booking,
      createdAt: payment.createdAt,
    });
  }
}
