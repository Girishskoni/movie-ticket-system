import { HttpStatus } from '@nestjs/common';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown[];
  };
  timestamp: string;
}

export class ApiResponseHelper {
  static success<T>(data: T, message = 'Operation successful'): ApiResponse<T> {
    return {
      success: true,
      data,
      message,
      timestamp: new Date().toISOString(),
    };
  }

  static error(
    code: string,
    message: string,
    details?: unknown[],
    statusCode = HttpStatus.BAD_REQUEST,
  ): ApiResponse {
    return {
      success: false,
      error: {
        code,
        message,
        details,
      },
      timestamp: new Date().toISOString(),
    };
  }

  static paginated<T>(
    data: T[],
    total: number,
    page: number,
    limit: number,
    message = 'Operation successful',
  ): ApiResponse<{ items: T[]; total: number; page: number; limit: number; totalPages: number }> {
    return {
      success: true,
      data: {
        items: data,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      message,
      timestamp: new Date().toISOString(),
    };
  }
}
