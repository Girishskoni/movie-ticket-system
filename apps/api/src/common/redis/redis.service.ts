import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger('RedisService');
  private client: Redis;

  constructor(private configService: ConfigService) {
    this.client = new Redis({
      host: this.configService.get<string>('REDIS_HOST') || 'localhost',
      port: this.configService.get<number>('REDIS_PORT') || 6379,
      password: this.configService.get<string>('REDIS_PASSWORD') || undefined,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.client.on('connect', () => {
      this.logger.log('Connected to Redis');
    });

    this.client.on('error', (err) => {
      this.logger.error('Redis error', err.message);
    });
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  // String operations
  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  // Session operations
  async setSession(sessionId: string, data: object, ttlSeconds = 1800): Promise<void> {
    await this.client.setex(`session:${sessionId}`, ttlSeconds, JSON.stringify(data));
  }

  async getSession(sessionId: string): Promise<object | null> {
    const data = await this.client.get(`session:${sessionId}`);
    return data ? JSON.parse(data) : null;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.client.del(`session:${sessionId}`);
  }

  // Seat lock operations
  async lockSeat(showtimeId: string, seatId: string, userId: string, ttlSeconds = 300): Promise<boolean> {
    const key = `seat-lock:${showtimeId}:${seatId}`;
    const result = await this.client.set(key, userId, 'EX', ttlSeconds, 'NX');
    return result === 'OK';
  }

  async unlockSeat(showtimeId: string, seatId: string, userId: string): Promise<boolean> {
    const key = `seat-lock:${showtimeId}:${seatId}`;
    const currentHolder = await this.client.get(key);
    if (currentHolder === userId) {
      await this.client.del(key);
      return true;
    }
    return false;
  }

  async isSeatLocked(showtimeId: string, seatId: string): Promise<boolean> {
    const key = `seat-lock:${showtimeId}:${seatId}`;
    const result = await this.client.exists(key);
    return result === 1;
  }

  // Caching operations
  async cacheGet(key: string): Promise<object | null> {
    const data = await this.client.get(`cache:${key}`);
    return data ? JSON.parse(data) : null;
  }

  async cacheSet(key: string, data: object, ttlSeconds = 300): Promise<void> {
    await this.client.setex(`cache:${key}`, ttlSeconds, JSON.stringify(data));
  }

  async cacheDel(key: string): Promise<void> {
    await this.client.del(`cache:${key}`);
  }

  async cacheDelByPattern(pattern: string): Promise<void> {
    const keys = await this.client.keys(`cache:${pattern}`);
    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  // Pub/Sub operations
  async publish(channel: string, message: string): Promise<void> {
    await this.client.publish(channel, message);
  }

  subscribe(channel: string): Redis {
    return this.client.duplicate();
  }
}
