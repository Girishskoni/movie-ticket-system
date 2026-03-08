import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('PrismaService');

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'info' },
      ],
    });
  }

  async onModuleInit() {
    this.logger.log('Connecting to database...');
    await this.$connect();
    this.logger.log('Database connected successfully');
    
    // Add event listeners for logging
    this.$on('error', (e) => {
      this.logger.error(`Prisma Error: ${e.message}`);
    });
    this.$on('warn', (e) => {
      this.logger.warn(`Prisma Warning: ${e.message}`);
    });
  }

  async onModuleDestroy() {
    this.logger.log('Disconnecting from database...');
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  // Clean up test data (useful for e2e tests)
  async cleanDatabase() {
    await this.$transaction([
      this.ticket.deleteMany(),
      this.paymentTransaction.deleteMany(),
      this.seatReservation.deleteMany(),
      this.booking.deleteMany(),
      this.savedPaymentMethod.deleteMany(),
      this.favoriteMovie.deleteMany(),
      this.favoriteTheater.deleteMany(),
      this.review.deleteMany(),
      this.showtime.deleteMany(),
      this.seat.deleteMany(),
      this.screen.deleteMany(),
      this.theater.deleteMany(),
      this.movie.deleteMany(),
      this.refreshToken.deleteMany(),
      this.otp.deleteMany(),
      this.user.deleteMany(),
    ]);
  }
}
