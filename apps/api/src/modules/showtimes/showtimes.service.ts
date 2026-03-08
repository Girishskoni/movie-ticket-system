import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { CreateShowtimeDto, UpdateShowtimeDto } from './dto/showtimes.dto';

@Injectable()
export class ShowtimesService {
  private readonly logger = new Logger('ShowtimesService');

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async findByMovie(movieId: string, date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    return this.prisma.showtime.findMany({
      where: {
        movieId,
        date: { gte: targetDate, lt: nextDate },
        isActive: true,
      },
      include: {
        screen: {
          include: { theater: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async findByTheater(theaterId: string, date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    return this.prisma.showtime.findMany({
      where: {
        screen: { theaterId },
        date: { gte: targetDate, lt: nextDate },
        isActive: true,
      },
      include: {
        movie: true,
        screen: true,
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async findById(id: string) {
    const showtime = await this.prisma.showtime.findUnique({
      where: { id },
      include: {
        movie: true,
        screen: {
          include: { theater: true },
        },
      },
    });

    if (!showtime) {
      throw new NotFoundException('Showtime not found');
    }

    return showtime;
  }

  async getSeats(showtimeId: string) {
    const cacheKey = `showtime:${showtimeId}:seats`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const seats = await this.prisma.seat.findMany({
      where: {
        screen: {
          showtimes: {
            some: { id: showtimeId },
          },
        },
        isActive: true,
      },
      include: {
        seatReservations: {
          where: {
            showtimeId,
            status: { in: ['SELECTED', 'RESERVED', 'BOOKED'] },
          },
        },
      },
      orderBy: [{ row: 'asc' }, { column: 'asc' }],
    });

    await this.redis.cacheSet(cacheKey, seats, 30); // Cache for 30 seconds
    return seats;
  }

  async create(dto: CreateShowtimeDto) {
    const startTime = new Date(dto.startTime);
    const movie = await this.prisma.movie.findUnique({ where: { id: dto.movieId } });
    
    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    const endTime = new Date(startTime.getTime() + movie.duration * 60000);

    const showtime = await this.prisma.showtime.create({
      data: {
        movieId: dto.movieId,
        screenId: dto.screenId,
        startTime,
        endTime,
        date: startTime,
        price: dto.price,
        isActive: dto.isActive ?? true,
      },
    });

    return showtime;
  }

  async update(id: string, dto: UpdateShowtimeDto) {
    const showtime = await this.prisma.showtime.update({
      where: { id },
      data: dto,
    });

    await this.redis.cacheDelByPattern(`showtime:${id}:*`);
    return showtime;
  }

  async delete(id: string) {
    await this.prisma.showtime.delete({ where: { id } });
    await this.redis.cacheDelByPattern(`showtime:${id}:*`);
    return { message: 'Showtime deleted successfully' };
  }
}
