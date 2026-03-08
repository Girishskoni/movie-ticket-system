import { IsNotEmpty, IsOptional, IsString, IsArray, IsNumber, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBookingDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  showtimeId: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  seatIds: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  promoCode?: string;
}

export class ConfirmBookingDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  bookingId: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  paymentIntentId: string;
}

export class CancelBookingDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  bookingId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class LockSeatsDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  showtimeId: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  seatIds: string[];
}

export class BookingResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  bookingReference: string;

  @ApiProperty()
  totalAmount: number;

  @ApiProperty()
  finalAmount: number;

  @ApiProperty()
  status: string;

  @ApiProperty()
  seatCount: number;
}
