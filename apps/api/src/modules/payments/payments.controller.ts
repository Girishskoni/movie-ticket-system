import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, Request, Headers, RawBodyRequest, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto, PaymentIntentDto } from './dto/payments.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('create-intent')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create payment intent' })
  @ApiResponse({ status: 200, description: 'Payment intent created' })
  async createPaymentIntent(
    @Request() req: any,
    @Body() dto: { bookingId: string; amount: number },
  ) {
    return this.paymentsService.createPaymentIntent(dto.bookingId, dto.amount);
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Handle Stripe webhook' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async handleWebhook(
    @Headers('stripe-signature') signature: string,
    @Body() payload: any,
  ) {
    return this.paymentsService.handleWebhook(payload, signature);
  }

  @Get('history')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get payment history' })
  @ApiResponse({ status: 200, description: 'Payment history' })
  async getPaymentHistory(
    @Request() req: any,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
  ) {
    return this.paymentsService.getPaymentHistory(req.user.id, page, limit);
  }

  @Get('methods')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get saved payment methods' })
  @ApiResponse({ status: 200, description: 'Saved payment methods' })
  async getSavedPaymentMethods(@Request() req: any) {
    return this.paymentsService.getSavedPaymentMethods(req.user.id);
  }

  @Post('methods')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Save a payment method' })
  @ApiResponse({ status: 201, description: 'Payment method saved' })
  async savePaymentMethod(
    @Request() req: any,
    @Body() dto: { paymentMethodId: string },
  ) {
    return this.paymentsService.savePaymentMethod(req.user.id, dto.paymentMethodId);
  }

  @Delete('methods/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete a payment method' })
  @ApiResponse({ status: 200, description: 'Payment method deleted' })
  async deletePaymentMethod(
    @Request() req: any,
    @Param('id') id: string,
  ) {
    return this.paymentsService.deletePaymentMethod(req.user.id, id);
  }
}
