import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service.js';

@Injectable()
export class RedisHealthIndicatorService {
  constructor(private readonly redisService: RedisService) {}

  async ping(): Promise<void> {
    const res = await this.redisService.ping();
    if (res !== 'PONG') {
      throw new Error(`Unexpected Redis PING response: ${res}`);
    }
  }
}
