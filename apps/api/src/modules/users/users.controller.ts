import { Controller, Get, Put, Delete, Body, Param, Query, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateProfileDto, ChangePasswordDto, AddFavoriteMovieDto, AddFavoriteTheaterDto, UserProfileResponseDto } from './dto/users.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile', type: UserProfileResponseDto })
  async getProfile(@Request() req: any) {
    return this.usersService.findById(req.user.id);
  }

  @Put('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated', type: UserProfileResponseDto })
  async updateProfile(@Request() req: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.id, dto);
  }

  @Put('me/password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  async changePassword(@Request() req: any, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(req.user.id, dto);
  }

  // Favorites - Movies
  @Get('me/favorites/movies')
  @ApiOperation({ summary: 'Get favorite movies' })
  @ApiResponse({ status: 200, description: 'List of favorite movies' })
  async getFavoriteMovies(@Request() req: any) {
    return this.usersService.getFavoriteMovies(req.user.id);
  }

  @Post('me/favorites/movies')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add movie to favorites' })
  @ApiResponse({ status: 201, description: 'Movie added to favorites' })
  async addFavoriteMovie(@Request() req: any, @Body() dto: AddFavoriteMovieDto) {
    return this.usersService.addFavoriteMovie(req.user.id, dto);
  }

  @Delete('me/favorites/movies/:movieId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove movie from favorites' })
  @ApiResponse({ status: 200, description: 'Movie removed from favorites' })
  async removeFavoriteMovie(@Request() req: any, @Param('movieId') movieId: string) {
    return this.usersService.removeFavoriteMovie(req.user.id, movieId);
  }

  // Favorites - Theaters
  @Get('me/favorites/theaters')
  @ApiOperation({ summary: 'Get favorite theaters' })
  @ApiResponse({ status: 200, description: 'List of favorite theaters' })
  async getFavoriteTheaters(@Request() req: any) {
    return this.usersService.getFavoriteTheaters(req.user.id);
  }

  @Post('me/favorites/theaters')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add theater to favorites' })
  @ApiResponse({ status: 201, description: 'Theater added to favorites' })
  async addFavoriteTheater(@Request() req: any, @Body() dto: AddFavoriteTheaterDto) {
    return this.usersService.addFavoriteTheater(req.user.id, dto);
  }

  @Delete('me/favorites/theaters/:theaterId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove theater from favorites' })
  @ApiResponse({ status: 200, description: 'Theater removed from favorites' })
  async removeFavoriteTheater(@Request() req: any, @Param('theaterId') theaterId: string) {
    return this.usersService.removeFavoriteTheater(req.user.id, theaterId);
  }

  // Booking History
  @Get('me/bookings')
  @ApiOperation({ summary: 'Get booking history' })
  @ApiResponse({ status: 200, description: 'List of user bookings' })
  async getBookingHistory(
    @Request() req: any,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
  ) {
    return this.usersService.getBookingHistory(req.user.id, page, limit);
  }
}
