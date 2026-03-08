import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { CreateBookingDto, LockSeatsDto, ConfirmBookingDto, CancelBookingDto } from './dto/bookings.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Bookings')
@Controller('bookings')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('lock-seats')
  @ApiOperation({ summary: 'Lock seats for booking' })
  @ApiResponse({ status: 200, description: 'Seats locked successfully' })
  async lockSeats(@Request() req: any, @Body() dto: LockSeatsDto) {
    return this.bookingsService.lockSeats(req.user.id, dto);
  }

  @Post('unlock-seats')
  @ApiOperation({ summary: 'Unlock seats' })
  @ApiResponse({ status: 200, description: 'Seats unlocked successfully' })
  async unlockSeats(
    @Request() req: any,
    @Body() dto: { showtimeId: string; seatIds: string[] },
  ) {
    return this.bookingsService.unlockSeats(req.user.id, dto.showtimeId, dto.seatIds);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new booking' })
  @ApiResponse({ status: 201, description: 'Booking created' })
  async create(@Request() req: any, @Body() dto: CreateBookingDto) {
    return this.bookingsService.createBooking(req.user.id, dto);
  }

  @Post('confirm')
  @ApiOperation({ summary: 'Confirm booking after payment' })
  @ApiResponse({ status: 200, description: 'Booking confirmed' })
  async confirm(@Request() req: any, @Body() dto: ConfirmBookingDto) {
    return this.bookingsService.confirmBooking(req.user.id, dto);
  }

  @Post('cancel')
  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiResponse({ status: 200, description: 'Booking cancelled' })
  async cancel(@Request() req: any, @Body() dto: CancelBookingDto) {
    return this.bookingsService.cancelBooking(req.user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get booking details' })
  @ApiResponse({ status: 200, description: 'Booking details' })
  async getBooking(@Request() req: any, @Param('id') id: string) {
    return this.bookingsService.getBookingById(id, req.user.id);
  }
}
