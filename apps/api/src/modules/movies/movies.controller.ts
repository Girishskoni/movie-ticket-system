import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { MoviesService } from './movies.service';
import { CreateMovieDto, UpdateMovieDto, MovieFilterDto, MovieResponseDto } from './dto/movies.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Movies')
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all movies with filters' })
  @ApiResponse({ status: 200, description: 'List of movies' })
  async findAll(@Query() filter: MovieFilterDto) {
    return this.moviesService.findAll(filter);
  }

  @Get('now-showing')
  @ApiOperation({ summary: 'Get now showing movies' })
  @ApiResponse({ status: 200, description: 'List of now showing movies' })
  async findNowShowing(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
  ) {
    return this.moviesService.findNowShowing(page, limit);
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Get upcoming movies' })
  @ApiResponse({ status: 200, description: 'List of upcoming movies' })
  async findUpcoming(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
  ) {
    return this.moviesService.findUpcoming(page, limit);
  }

  @Get('trending')
  @ApiOperation({ summary: 'Get trending movies' })
  @ApiResponse({ status: 200, description: 'List of trending movies' })
  async findTrending(@Query('limit') limit: number = 10) {
    return this.moviesService.findTrending(limit);
  }

  @Get('genres')
  @ApiOperation({ summary: 'Get all available genres' })
  @ApiResponse({ status: 200, description: 'List of genres' })
  async getGenres() {
    return this.moviesService.getGenres();
  }

  @Get('languages')
  @ApiOperation({ summary: 'Get all available languages' })
  @ApiResponse({ status: 200, description: 'List of languages' })
  async getLanguages() {
    return this.moviesService.getLanguages();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get movie by ID' })
  @ApiResponse({ status: 200, description: 'Movie details', type: MovieResponseDto })
  async findById(@Param('id') id: string) {
    return this.moviesService.findById(id);
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get movie by slug' })
  @ApiResponse({ status: 200, description: 'Movie details with showtimes' })
  async findBySlug(@Param('slug') slug: string) {
    return this.moviesService.findBySlug(slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new movie (admin)' })
  @ApiResponse({ status: 201, description: 'Movie created' })
  async create(@Body() dto: CreateMovieDto) {
    return this.moviesService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update movie (admin)' })
  @ApiResponse({ status: 200, description: 'Movie updated' })
  async update(@Param('id') id: string, @Body() dto: UpdateMovieDto) {
    return this.moviesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete movie (admin)' })
  @ApiResponse({ status: 200, description: 'Movie deleted' })
  async delete(@Param('id') id: string) {
    return this.moviesService.delete(id);
  }
}
