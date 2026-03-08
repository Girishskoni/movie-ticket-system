import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class TicketsService {
  private readonly logger = new Logger('TicketsService');

  constructor(private prisma: PrismaService) {}

  async generateTickets(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        showtime: {
          include: {
            movie: true,
            screen: { include: { theater: true } },
          },
        },
        seatReservations: { include: { seat: true } },
        user: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Generate tickets for each seat
    const tickets = [];
    for (const reservation of booking.seatReservations) {
      const ticketNumber = `TKT${Date.now().toString(36).toUpperCase()}${uuidv4().slice(0, 8).toUpperCase()}`;
      
      // Generate QR code (in production, use a proper QR code library)
      const qrCode = Buffer.from(JSON.stringify({
        ticketId: ticketNumber,
        bookingId,
        seatId: reservation.seatId,
      })).toString('base64');

      const ticket = await this.prisma.ticket.create({
        data: {
          userId: booking.userId,
          bookingId,
          ticketNumber,
          qrCode,
          seatLabel: reservation.seat.label,
          movieTitle: booking.showtime.movie.title,
          theaterName: booking.showtime.screen.theater.name,
          screenName: booking.showtime.screen.name,
          showDate: booking.showtime.date,
          showTime: booking.showtime.startTime,
          status: 'ACTIVE',
        },
      });

      tickets.push(ticket);
    }

    return tickets;
  }

  async getTicketById(ticketId: string, userId: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, userId },
      include: {
        booking: {
          include: {
            showtime: {
              include: { movie: true, screen: { include: { theater: true } } },
            },
          },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  async getActiveTickets(userId: string) {
    return this.prisma.ticket.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        showDate: { gte: new Date() },
      },
      include: {
        booking: {
          include: {
            showtime: { include: { movie: true, screen: { include: { theater: true } } } },
          },
        },
      },
      orderBy: [{ showDate: 'asc' }, { showTime: 'asc' }],
    });
  }

  async validateTicket(ticketId: string, qrData: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
    });

    if (!ticket) {
      return { valid: false, message: 'Ticket not found' };
    }

    // Verify QR code
    const decodedData = Buffer.from(qrData, 'base64').toString();
    const parsedData = JSON.parse(decodedData);

    if (parsedData.ticketId !== ticket.ticketNumber) {
      return { valid: false, message: 'Invalid QR code' };
    }

    if (ticket.status !== 'ACTIVE') {
      return { valid: false, message: 'Ticket already used or cancelled' };
    }

    // Check if show has started
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: ticket.booking.showtimeId },
    });

    if (showtime && new Date(showtime.startTime) < new Date()) {
      return { valid: false, message: 'Show has already started' };
    }

    // Mark ticket as used
    await this.prisma.ticket.update({
      where: { id: ticketId },
      data: { status: 'USED', checkedInAt: new Date() },
    });

    return { valid: true, message: 'Ticket validated successfully' };
  }

  async shareTicket(ticketId: string, userId: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, userId },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    // Generate a shareable link (in production, implement proper sharing logic)
    return {
      shareUrl: `${process.env.FRONTEND_URL}/tickets/${ticketId}/share`,
      ticketNumber: ticket.ticketNumber,
    };
  }
}
