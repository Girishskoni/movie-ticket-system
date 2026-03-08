import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ShowtimesService } from './showtimes.service';
import { CreateShowtimeDto, UpdateShowtimeDto } from './dto/showtimes.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Showtimes')
@Controller('showtimes')
export class ShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Get('movie/:movieId')
  @ApiOperation({ summary: 'Get showtimes for a movie' })
  @ApiResponse({ status: 200, description: 'List of showtimes' })
  async findByMovie(
    @Param('movieId') movieId: string,
    @Query('date') date?: string,
  ) {
    return this.showtimesService.findByMovie(movieId, date);
  }

  @Get('theater/:theaterId')
  @ApiOperation({ summary: 'Get showtimes for a theater' })
  @ApiResponse({ status: 200, description: 'List of showtimes' })
  async findByTheater(
    @Param('theaterId') theaterId: string,
    @Query('date') date?: string,
  ) {
    return this.showtimesService.findByTheater(theaterId, date);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get showtime by ID' })
  @ApiResponse({ status: 200, description: 'Showtime details' })
  async findById(@Param('id') id: string) {
    return this.showtimesService.findById(id);
  }

  @Get(':id/seats')
  @ApiOperation({ summary: 'Get seats for a showtime' })
  @ApiResponse({ status: 200, description: 'List of seats with availability' })
  async getSeats(@Param('id') id: string) {
    return this.showtimesService.getSeats(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new showtime (admin)' })
  @ApiResponse({ status: 201, description: 'Showtime created' })
  async create(@Body() dto: CreateShowtimeDto) {
    return this.showtimesService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update showtime (admin)' })
  @ApiResponse({ status: 200, description: 'Showtime updated' })
  async update(@Param('id') id: string, @Body() dto: UpdateShowtimeDto) {
    return this.showtimesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete showtime (admin)' })
  @ApiResponse({ status: 200, description: 'Showtime deleted' })
  async delete(@Param('id') id: string) {
    return this.showtimesService.delete(id);
  }
}
