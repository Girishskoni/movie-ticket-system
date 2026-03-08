import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { TheatersService } from './theaters.service';
import { CreateTheaterDto, UpdateTheaterDto, TheaterFilterDto } from './dto/theaters.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Theaters')
@Controller('theaters')
export class TheatersController {
  constructor(private readonly theatersService: TheatersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all theaters with filters' })
  @ApiResponse({ status: 200, description: 'List of theaters' })
  async findAll(@Query() filter: TheaterFilterDto) {
    return this.theatersService.findAll(filter);
  }

  @Get('cities')
  @ApiOperation({ summary: 'Get all available cities' })
  @ApiResponse({ status: 200, description: 'List of cities' })
  async getCities() {
    return this.theatersService.getCities();
  }

  @Get('amenities')
  @ApiOperation({ summary: 'Get all available amenities' })
  @ApiResponse({ status: 200, description: 'List of amenities' })
  async getAmenities() {
    return this.theatersService.getAmenities();
  }

  @Get('movie/:movieId/showtimes')
  @ApiOperation({ summary: 'Get showtimes for a movie across all theaters' })
  @ApiResponse({ status: 200, description: 'List of showtimes' })
  async getShowtimesForMovie(
    @Param('movieId') movieId: string,
    @Query('date') date?: string,
  ) {
    return this.theatersService.getShowtimesForMovie(movieId, date);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get theater by ID' })
  @ApiResponse({ status: 200, description: 'Theater details' })
  async findById(@Param('id') id: string) {
    return this.theatersService.findById(id);
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get theater by slug' })
  @ApiResponse({ status: 200, description: 'Theater details' })
  async findBySlug(@Param('slug') slug: string) {
    return this.theatersService.findBySlug(slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new theater (admin)' })
  @ApiResponse({ status: 201, description: 'Theater created' })
  async create(@Body() dto: CreateTheaterDto) {
    return this.theatersService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update theater (admin)' })
  @ApiResponse({ status: 200, description: 'Theater updated' })
  async update(@Param('id') id: string, @Body() dto: UpdateTheaterDto) {
    return this.theatersService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete theater (admin)' })
  @ApiResponse({ status: 200, description: 'Theater deleted' })
  async delete(@Param('id') id: string) {
    return this.theatersService.delete(id);
  }
}
