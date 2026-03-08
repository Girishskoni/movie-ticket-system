import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');
  private stripe: Stripe;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
    this.stripe = new Stripe(
      this.configService.get<string>('STRIPE_SECRET_KEY') || '',
      { apiVersion: '2023-10-16' as any },
    );
  }

  async createPaymentIntent(bookingId: string, amount: number) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: 'inr',
      metadata: {
        bookingId,
        userId: booking.userId,
      },
    });

    // Create payment transaction record
    await this.prisma.paymentTransaction.create({
      data: {
        userId: booking.userId,
        bookingId,
        stripePaymentId: paymentIntent.id,
        amount,
        status: 'PENDING',
        method: 'CARD', // Default, will be updated based on payment
      },
    });

    return {
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    };
  }

  async handleWebhook(payload: any, signature: string) {
    const webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
    
    try {
      const event = this.stripe.webhooks.constructEvent(payload, signature, webhookSecret || '');
      
      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.handlePaymentSuccess(event.data.object);
          break;
        case 'payment_intent.payment_failed':
          await this.handlePaymentFailure(event.data.object);
          break;
        case 'charge.refunded':
          await this.handleRefund(event.data.object);
          break;
      }

      return { received: true };
    } catch (err) {
      this.logger.error('Webhook error', err);
      throw new Error(`Webhook Error: ${err.message}`);
    }
  }

  private async handlePaymentSuccess(paymentIntent: any) {
    const { bookingId } = paymentIntent.metadata;

    await this.prisma.paymentTransaction.updateMany({
      where: { stripePaymentId: paymentIntent.id },
      data: {
        status: 'COMPLETED',
        method: paymentIntent.payment_method_types[0] as any,
      },
    });

    this.logger.log(`Payment succeeded for booking ${bookingId}`);
  }

  private async handlePaymentFailure(paymentIntent: any) {
    const { bookingId } = paymentIntent.metadata;

    await this.prisma.paymentTransaction.updateMany({
      where: { stripePaymentId: paymentIntent.id },
      data: {
        status: 'FAILED',
        failureReason: paymentIntent.last_payment_error?.message,
      },
    });

    // Expire the booking
    if (bookingId) {
      await this.prisma.booking.update({
        where: { id: bookingId },
        data: { status: 'EXPIRED' },
      });
    }

    this.logger.log(`Payment failed for booking ${bookingId}`);
  }

  private async handleRefund(charge: any) {
    const paymentTransaction = await this.prisma.paymentTransaction.findFirst({
      where: { stripePaymentId: charge.payment_intent },
    });

    if (paymentTransaction) {
      await this.prisma.paymentTransaction.update({
        where: { id: paymentTransaction.id },
        data: {
          status: 'REFUNDED',
          refundedAmount: charge.amount_refunded / 100,
          refundId: charge.id,
        },
      });

      // Update booking status
      if (paymentTransaction.bookingId) {
        await this.prisma.booking.update({
          where: { id: paymentTransaction.bookingId },
          data: { status: 'REFUNDED' },
        });
      }
    }
  }

  async getPaymentHistory(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      this.prisma.paymentTransaction.findMany({
        where: { userId },
        include: {
          booking: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.paymentTransaction.count({
        where: { userId },
      }),
    ]);

    return {
      items: transactions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async savePaymentMethod(userId: string, paymentMethodId: string) {
    const paymentMethod = await this.stripe.paymentMethods.retrieve(paymentMethodId);
    
    await this.prisma.savedPaymentMethod.create({
      data: {
        userId,
        stripeMethodId: paymentMethodId,
        type: paymentMethod.type as any,
        cardBrand: paymentMethod.card?.brand,
        cardLast4: paymentMethod.card?.last4?.toString(),
        cardExpMonth: paymentMethod.card?.exp_month,
        cardExpYear: paymentMethod.card?.exp_year,
      },
    });

    return { message: 'Payment method saved' };
  }

  async getSavedPaymentMethods(userId: string) {
    return this.prisma.savedPaymentMethod.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deletePaymentMethod(userId: string, paymentMethodId: string) {
    await this.prisma.savedPaymentMethod.delete({
      where: {
        userId_stripeMethodId: {
          userId,
          stripeMethodId: paymentMethodId,
        },
      },
    });

    return { message: 'Payment method deleted' };
  }
}
