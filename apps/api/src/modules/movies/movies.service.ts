import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { CreateMovieDto, UpdateMovieDto, MovieFilterDto } from './dto/movies.dto';

@Injectable()
export class MoviesService {
  private readonly logger = new Logger('MoviesService');

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async findAll(filter: MovieFilterDto) {
    const { status, genre, language, sortBy = 'releaseDate', page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (genre) {
      where.genre = { has: genre };
    }

    if (language) {
      where.language = language;
    }

    // Build orderBy
    let orderBy: any = { releaseDate: 'desc' };
    if (sortBy === 'rating') {
      orderBy = { rating: 'desc' };
    } else if (sortBy === 'popularity') {
      orderBy = { ratingCount: 'desc' };
    }

    const [movies, total] = await Promise.all([
      this.prisma.movie.findMany({
        where,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.movie.count({ where }),
    ]);

    return {
      items: movies,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findNowShowing(page = 1, limit = 20) {
    const now = new Date();
    return this.findAll({
      status: 'NOW_SHOWING',
      page,
      limit,
      sortBy: 'releaseDate',
    });
  }

  async findUpcoming(page = 1, limit = 20) {
    return this.findAll({
      status: 'COMING_SOON',
      page,
      limit,
      sortBy: 'releaseDate',
    });
  }

  async findTrending(limit = 10) {
    const cacheKey = `movies:trending:${limit}`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const movies = await this.prisma.movie.findMany({
      where: {
        status: 'NOW_SHOWING',
        isTrending: true,
      },
      orderBy: { rating: 'desc' },
      take: limit,
    });

    await this.redis.cacheSet(cacheKey, movies, 300); // Cache for 5 minutes
    return movies;
  }

  async findById(id: string) {
    const cacheKey = `movies:${id}`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const movie = await this.prisma.movie.findUnique({
      where: { id },
      include: {
        reviews: {
          where: { isActive: true },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    await this.redis.cacheSet(cacheKey, movie, 300);
    return movie;
  }

  async findBySlug(slug: string) {
    const cacheKey = `movies:slug:${slug}`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const movie = await this.prisma.movie.findUnique({
      where: { slug },
      include: {
        showtimes: {
          where: {
            date: { gte: new Date() },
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
        },
      },
    });

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    await this.redis.cacheSet(cacheKey, movie, 300);
    return movie;
  }

  async create(dto: CreateMovieDto) {
    const movie = await this.prisma.movie.create({
      data: {
        ...dto,
        releaseDate: new Date(dto.releaseDate),
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      },
    });

    // Invalidate cache
    await this.redis.cacheDelByPattern('movies:*');

    return movie;
  }

  async update(id: string, dto: UpdateMovieDto) {
    const movie = await this.prisma.movie.update({
      where: { id },
      data: dto,
    });

    // Invalidate cache
    await this.redis.cacheDelByPattern('movies:*');

    return movie;
  }

  async delete(id: string) {
    await this.prisma.movie.delete({ where: { id } });
    
    // Invalidate cache
    await this.redis.cacheDelByPattern('movies:*');

    return { message: 'Movie deleted successfully' };
  }

  async getGenres() {
    const movies = await this.prisma.movie.findMany({
      select: { genre: true },
      distinct: ['genre'],
    });

    const genres = new Set<string>();
    movies.forEach((movie) => {
      movie.genre.forEach((g) => genres.add(g));
    });

    return Array.from(genres).sort();
  }

  async getLanguages() {
    const movies = await this.prisma.movie.findMany({
      select: { language: true },
      distinct: ['language'],
    });

    return movies.map((m) => m.language).sort();
  }

  async addReview(movieId: string, userId: string, rating: number, title?: string, content?: string) {
    const movie = await this.prisma.movie.findUnique({ where: { id: movieId } });
    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    const review = await this.prisma.review.upsert({
      where: {
        movieId_userId: {
          movieId,
          userId,
        },
      },
      update: {
        rating,
        title,
        content,
        isActive: true,
      },
      create: {
        movieId,
        userId,
        rating,
        title,
        content,
        isVerified: true,
      },
    });

    // Update movie rating
    const aggregations = await this.prisma.review.aggregate({
      where: { movieId, isActive: true },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await this.prisma.movie.update({
      where: { id: movieId },
      data: {
        rating: aggregations._avg.rating || 0,
        ratingCount: aggregations._count.rating,
      },
    });

    return review;
  }
}
