import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../database/prisma.service';
import { UpdateProfileDto, ChangePasswordDto, AddFavoriteMovieDto, AddFavoriteTheaterDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger('UsersService');

  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        gender: true,
        dateOfBirth: true,
        profileImage: true,
        role: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        preferredLocation: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        gender: dto.gender,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        profileImage: dto.profileImage,
        preferredLocation: dto.preferredLocation,
      },
    });

    return this.findById(user.id);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(dto.currentPassword, user.password);
    if (!isPasswordValid) {
      throw new ConflictException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return { message: 'Password changed successfully' };
  }

  async addFavoriteMovie(userId: string, dto: AddFavoriteMovieDto) {
    // Check if movie exists
    const movie = await this.prisma.movie.findUnique({
      where: { id: dto.movieId },
    });

    if (!movie) {
      throw new NotFoundException('Movie not found');
    }

    // Check if already a favorite
    const existing = await this.prisma.favoriteMovie.findUnique({
      where: {
        userId_movieId: {
          userId,
          movieId: dto.movieId,
        },
      },
    });

    if (existing) {
      return { message: 'Movie already in favorites' };
    }

    await this.prisma.favoriteMovie.create({
      data: {
        userId,
        movieId: dto.movieId,
      },
    });

    return { message: 'Movie added to favorites' };
  }

  async removeFavoriteMovie(userId: string, movieId: string) {
    await this.prisma.favoriteMovie.delete({
      where: {
        userId_movieId: {
          userId,
          movieId,
        },
      },
    });

    return { message: 'Movie removed from favorites' };
  }

  async getFavoriteMovies(userId: string) {
    return this.prisma.favoriteMovie.findMany({
      where: { userId },
      include: {
        movie: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addFavoriteTheater(userId: string, dto: AddFavoriteTheaterDto) {
    // Check if theater exists
    const theater = await this.prisma.theater.findUnique({
      where: { id: dto.theaterId },
    });

    if (!theater) {
      throw new NotFoundException('Theater not found');
    }

    // Check if already a favorite
    const existing = await this.prisma.favoriteTheater.findUnique({
      where: {
        userId_theaterId: {
          userId,
          theaterId: dto.theaterId,
        },
      },
    });

    if (existing) {
      return { message: 'Theater already in favorites' };
    }

    await this.prisma.favoriteTheater.create({
      data: {
        userId,
        theaterId: dto.theaterId,
      },
    });

    return { message: 'Theater added to favorites' };
  }

  async removeFavoriteTheater(userId: string, theaterId: string) {
    await this.prisma.favoriteTheater.delete({
      where: {
        userId_theaterId: {
          userId,
          theaterId,
        },
      },
    });

    return { message: 'Theater removed from favorites' };
  }

  async getFavoriteTheaters(userId: string) {
    return this.prisma.favoriteTheater.findMany({
      where: { userId },
      include: {
        theater: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getBookingHistory(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [bookings, total] = await Promise.all([
      this.prisma.booking.findMany({
        where: { userId },
        include: {
          showtime: {
            include: {
              movie: true,
              screen: {
                include: {
                  theater: true,
                },
              },
            },
          },
          tickets: true,
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.booking.count({
        where: { userId },
      }),
    ]);

    return {
      items: bookings,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
