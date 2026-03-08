import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { CreateTheaterDto, UpdateTheaterDto, TheaterFilterDto } from './dto/theaters.dto';

@Injectable()
export class TheatersService {
  private readonly logger = new Logger('TheatersService');

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async findAll(filter: TheaterFilterDto) {
    const { city, amenity, format, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: any = { isActive: true };

    if (city) {
      where.city = city;
    }

    if (amenity) {
      where.amenities = { has: amenity };
    }

    if (format) {
      where.formats = { has: format };
    }

    const [theaters, total] = await Promise.all([
      this.prisma.theater.findMany({
        where,
        include: {
          screens: {
            where: { isActive: true },
          },
        },
        skip,
        take: limit,
      }),
      this.prisma.theater.count({ where }),
    ]);

    return {
      items: theaters,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findById(id: string) {
    const cacheKey = `theaters:${id}`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const theater = await this.prisma.theater.findUnique({
      where: { id },
      include: {
        screens: {
          where: { isActive: true },
          include: {
            seats: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    if (!theater) {
      throw new NotFoundException('Theater not found');
    }

    await this.redis.cacheSet(cacheKey, theater, 300);
    return theater;
  }

  async findBySlug(slug: string) {
    const cacheKey = `theaters:slug:${slug}`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const theater = await this.prisma.theater.findUnique({
      where: { slug },
      include: {
        screens: {
          where: { isActive: true },
        },
      },
    });

    if (!theater) {
      throw new NotFoundException('Theater not found');
    }

    await this.redis.cacheSet(cacheKey, theater, 300);
    return theater;
  }

  async create(dto: CreateTheaterDto) {
    const theater = await this.prisma.theater.create({
      data: dto,
    });

    await this.redis.cacheDelByPattern('theaters:*');
    return theater;
  }

  async update(id: string, dto: UpdateTheaterDto) {
    const theater = await this.prisma.theater.update({
      where: { id },
      data: dto,
    });

    await this.redis.cacheDelByPattern('theaters:*');
    return theater;
  }

  async delete(id: string) {
    await this.prisma.theater.delete({ where: { id } });
    await this.redis.cacheDelByPattern('theaters:*');
    return { message: 'Theater deleted successfully' };
  }

  async getCities() {
    const theaters = await this.prisma.theater.findMany({
      where: { isActive: true },
      select: { city: true },
      distinct: ['city'],
    });
    return theaters.map((t) => t.city).sort();
  }

  async getAmenities() {
    const theaters = await this.prisma.theater.findMany({
      where: { isActive: true },
      select: { amenities: true },
    });

    const amenities = new Set<string>();
    theaters.forEach((theater) => {
      theater.amenities.forEach((a) => amenities.add(a));
    });

    return Array.from(amenities).sort();
  }

  async getShowtimesForMovie(movieId: string, date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    const showtimes = await this.prisma.showtime.findMany({
      where: {
        movieId,
        date: {
          gte: targetDate,
          lt: nextDate,
        },
        isActive: true,
      },
      include: {
        screen: {
          include: {
            theater: true,
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    return showtimes;
  }
}
