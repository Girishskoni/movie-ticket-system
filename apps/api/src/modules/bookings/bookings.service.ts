import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { CreateBookingDto, LockSeatsDto, ConfirmBookingDto, CancelBookingDto } from './dto/bookings.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger('BookingsService');
  private readonly SEAT_LOCK_TTL = 300; // 5 minutes

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async lockSeats(userId: string, dto: LockSeatsDto) {
    const { showtimeId, seatIds } = dto;

    // Check showtime exists and is valid
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      include: { movie: true, screen: true },
    });

    if (!showtime) {
      throw new NotFoundException('Showtime not found');
    }

    // Check if showtime has started
    if (new Date(showtime.startTime) < new Date()) {
      throw new BadRequestException('Showtime has already started');
    }

    // Check seats are available
    const existingReservations = await this.prisma.seatReservation.findMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
        status: { in: ['SELECTED', 'RESERVED', 'BOOKED'] },
      },
    });

    if (existingReservations.length > 0) {
      throw new BadRequestException('Some seats are not available');
    }

    // Lock seats in Redis
    const lockedSeats: string[] = [];
    for (const seatId of seatIds) {
      const locked = await this.redis.lockSeat(showtimeId, seatId, userId, this.SEAT_LOCK_TTL);
      if (locked) {
        lockedSeats.push(seatId);
      }
    }

    if (lockedSeats.length !== seatIds.length) {
      // Unlock partially locked seats
      for (const seatId of lockedSeats) {
        await this.redis.unlockSeat(showtimeId, seatId, userId);
      }
      throw new BadRequestException('Some seats could not be locked');
    }

    // Create seat reservations in database
    const expiresAt = new Date(Date.now() + this.SEAT_LOCK_TTL * 1000);
    await this.prisma.seatReservation.createMany({
      data: seatIds.map((seatId) => ({
        seatId,
        showtimeId,
        status: 'SELECTED',
        reservedAt: new Date(),
        expiresAt,
        lockedBy: userId,
      })),
    });

    return {
      lockedSeats,
      expiresAt,
      message: 'Seats locked successfully',
    };
  }

  async unlockSeats(userId: string, showtimeId: string, seatIds: string[]) {
    for (const seatId of seatIds) {
      await this.redis.unlockSeat(showtimeId, seatId, userId);
    }

    // Remove seat reservations
    await this.prisma.seatReservation.deleteMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
        lockedBy: userId,
        status: 'SELECTED',
      },
    });

    return { message: 'Seats unlocked successfully' };
  }

  async createBooking(userId: string, dto: CreateBookingDto) {
    const { showtimeId, seatIds, promoCode } = dto;

    // Verify seats are still locked by this user
    for (const seatId of seatIds) {
      const isLocked = await this.redis.isSeatLocked(showtimeId, seatId);
      if (!isLocked) {
        throw new BadRequestException('Seat reservation expired. Please select seats again.');
      }
    }

    // Get showtime and seats details
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      include: { movie: true, screen: { include: { theater: true } } },
    });

    if (!showtime) {
      throw new NotFoundException('Showtime not found');
    }

    const seats = await this.prisma.seat.findMany({
      where: { id: { in: seatIds } },
    });

    // Calculate total
    const totalAmount = seats.reduce((sum, seat) => sum + seat.price, 0);
    let discountAmount = 0;
    let finalAmount = totalAmount;

    // Apply promo code if provided
    if (promoCode) {
      const promo = await this.prisma.promoCode.findUnique({
        where: { code: promoCode },
      });

      if (promo && promo.isActive && new Date() >= promo.validFrom && new Date() <= promo.validUntil) {
        if (promo.minAmount && totalAmount < promo.minAmount) {
          throw new BadRequestException(`Minimum amount of ${promo.minAmount} required for this promo code`);
        }

        if (promo.discountType === 'PERCENTAGE') {
          discountAmount = (totalAmount * promo.discountValue) / 100;
        } else {
          discountAmount = promo.discountValue;
        }

        finalAmount = totalAmount - discountAmount;

        // Update promo usage
        await this.prisma.promoCode.update({
          where: { id: promo.id },
          data: { usedCount: { increment: 1 } },
        });
      }
    }

    // Generate booking reference
    const bookingReference = `BK${Date.now().toString(36).toUpperCase()}${uuidv4().slice(0, 6).toUpperCase()}`;

    // Create booking
    const booking = await this.prisma.booking.create({
      data: {
        userId,
        showtimeId,
        bookingReference,
        totalAmount,
        discountAmount,
        finalAmount,
        promoCodeUsed: promoCode || null,
        seatCount: seatIds.length,
        bookingExpiresAt: new Date(Date.now() + this.SEAT_LOCK_TTL * 1000),
        status: 'PENDING',
      },
    });

    // Update seat reservations
    await this.prisma.seatReservation.updateMany({
      where: {
        showtimeId,
        seatId: { in: seatIds },
        lockedBy: userId,
      },
      data: {
        status: 'RESERVED',
        bookingId: booking.id,
      },
    });

    return {
      booking: {
        id: booking.id,
        bookingReference: booking.bookingReference,
        totalAmount: booking.totalAmount,
        discountAmount: booking.discountAmount,
        finalAmount: booking.finalAmount,
        seatCount: booking.seatCount,
        expiresAt: booking.bookingExpiresAt,
      },
      showtime,
      seats,
    };
  }

  async confirmBooking(userId: string, dto: ConfirmBookingDto) {
    const { bookingId, paymentIntentId } = dto;

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        showtime: { include: { movie: true, screen: { include: { theater: true } } } },
        seatReservations: { include: { seat: true } },
      },
    });

    if (!booking || booking.userId !== userId) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== 'PENDING') {
      throw new BadRequestException('Booking is not in pending state');
    }

    if (new Date() > booking.bookingExpiresAt) {
      // Expire the booking
      await this.expireBooking(bookingId);
      throw new BadRequestException('Booking has expired');
    }

    // Update booking status
    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'CONFIRMED' },
    });

    // Update seat reservations to BOOKED
    await this.prisma.seatReservation.updateMany({
      where: {
        bookingId,
      },
      data: {
        status: 'BOOKED',
      },
    });

    // Unlock seats from Redis (payment successful)
    for (const reservation of booking.seatReservations) {
      await this.redis.unlockSeat(booking.showtimeId, reservation.seatId, userId);
    }

    return { message: 'Booking confirmed successfully', bookingId };
  }

  async cancelBooking(userId: string, dto: CancelBookingDto) {
    const { bookingId, reason } = dto;

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking || booking.userId !== userId) {
      throw new NotFoundException('Booking not found');
    }

    if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
      throw new BadRequestException('Booking cannot be cancelled');
    }

    // Cancel booking
    await this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    });

    // Release seat reservations
    await this.prisma.seatReservation.updateMany({
      where: { bookingId },
      data: { status: 'AVAILABLE' },
    });

    // Unlock seats from Redis
    const reservations = await this.prisma.seatReservation.findMany({
      where: { bookingId },
    });

    for (const reservation of reservations) {
      await this.redis.unlockSeat(booking.showtimeId, reservation.seatId, userId);
    }

    // TODO: Process refund if booking was confirmed
    // This would integrate with the payment module

    return { message: 'Booking cancelled successfully' };
  }

  private async expireBooking(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) return;

    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'EXPIRED' },
    });

    await this.prisma.seatReservation.updateMany({
      where: { bookingId },
      data: { status: 'AVAILABLE' },
    });
  }

  async getBookingById(bookingId: string, userId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, userId },
      include: {
        showtime: {
          include: {
            movie: true,
            screen: { include: { theater: true } },
          },
        },
        seatReservations: {
          include: { seat: true },
        },
        payments: true,
        tickets: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }
}
