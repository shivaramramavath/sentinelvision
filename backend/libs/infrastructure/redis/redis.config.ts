import type { RedisOptions } from 'ioredis';
import type { AppConfig } from '../../configuration/env.schema.js';

export function createRedisOptions(config: AppConfig): RedisOptions {
  return {
    host: config.REDIS_HOST,
    port: config.REDIS_PORT,
    maxRetriesPerRequest: null,
    lazyConnect: false,
    retryStrategy: (times: number) => Math.min(times * 100, 3000),
  };
}
