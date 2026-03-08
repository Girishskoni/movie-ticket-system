import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SearchService } from './search.service';

@ApiTags('Search')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @ApiOperation({ summary: 'Search movies and theaters' })
  @ApiResponse({ status: 200, description: 'Search results' })
  async search(
    @Query('q') query: string,
    @Query('type') type?: 'movies' | 'theaters' | 'all',
  ) {
    return this.searchService.search(query, type);
  }

  @Get('actor/:actorName')
  @ApiOperation({ summary: 'Search movies by actor' })
  @ApiResponse({ status: 200, description: 'Movies by actor' })
  async searchByActor(actorName: string) {
    return this.searchService.searchMoviesByActor(actorName);
  }

  @Get('suggestions')
  @ApiOperation({ summary: 'Get search suggestions' })
  @ApiResponse({ status: 200, description: 'Search suggestions' })
  async getSuggestions(@Query('q') query: string) {
    return this.searchService.getSearchSuggestions(query);
  }
}
