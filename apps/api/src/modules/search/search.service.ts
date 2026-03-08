import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';

@Injectable()
export class SearchService {
  private readonly logger = new Logger('SearchService');

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async search(query: string, type?: 'movies' | 'theaters' | 'all') {
    const cacheKey = `search:${query}:${type || 'all'}`;
    const cached = await this.redis.cacheGet(cacheKey);
    
    if (cached) {
      return cached;
    }

    const results: {
      movies?: any[];
      theaters?: any[];
    } = {};

    const searchQuery = {
      contains: query,
      mode: 'insensitive' as const,
    };

    // Search movies
    if (type === 'all' || type === 'movies') {
      results.movies = await this.prisma.movie.findMany({
        where: {
          OR: [
            { title: searchQuery },
            { director: searchQuery },
            { cast: { hasSome: [query] } },
          ],
          status: 'NOW_SHOWING',
        },
        select: {
          id: true,
          title: true,
          slug: true,
          posterUrl: true,
          rating: true,
          language: true,
          genre: true,
        },
        take: 20,
        orderBy: { rating: 'desc' },
      });
    }

    // Search theaters
    if (type === 'all' || type === 'theaters') {
      results.theaters = await this.prisma.theater.findMany({
        where: {
          OR: [
            { name: searchQuery },
            { city: searchQuery },
          ],
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          city: true,
          address: true,
          amenities: true,
        },
        take: 20,
      });
    }

    const result = results;
    await this.redis.cacheSet(cacheKey, result, 300); // Cache for 5 minutes

    return result;
  }

  async searchMoviesByActor(actorName: string) {
    return this.prisma.movie.findMany({
      where: {
        cast: { has: actorName },
        status: 'NOW_SHOWING',
      },
      select: {
        id: true,
        title: true,
        slug: true,
        posterUrl: true,
        rating: true,
        releaseDate: true,
      },
      orderBy: { releaseDate: 'desc' },
    });
  }

  async getSearchSuggestions(query: string) {
    const suggestions: string[] = [];

    // Get movie title suggestions
    const movies = await this.prisma.movie.findMany({
      where: {
        title: { contains: query, mode: 'insensitive' },
        status: 'NOW_SHOWING',
      },
      select: { title: true },
      take: 5,
    });
    suggestions.push(...movies.map(m => m.title));

    // Get theater suggestions
    const theaters = await this.prisma.theater.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { city: { contains: query, mode: 'insensitive' } },
        ],
        isActive: true,
      },
      select: { name: true },
      take: 5,
    });
    suggestions.push(...theaters.map(t => t.name));

    return [...new Set(suggestions)].slice(0, 10);
  }
}
