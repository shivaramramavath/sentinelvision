import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { ANALYTICS_CACHE_KEYS } from '../../infrastructure/cache/analytics-cache.keys.js';

@Injectable()
export class AnalyticsCacheListener {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  @OnEvent('candidate.created')
  @OnEvent('sighting.changed')
  @OnEvent('review.completed')
  @OnEvent('case.updated')
  @OnEvent('camera.status')
  @OnEvent('device.updated')
  async invalidateOverview(): Promise<void> {
    await this.redis.del(ANALYTICS_CACHE_KEYS.overviewKey).catch(() => 0);
  }
}
