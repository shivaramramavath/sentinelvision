import type { RedisOptions } from 'ioredis';
import type { AppConfig } from '../../configuration/env.schema.js';

export function createRedisOptions(config: AppConfig): RedisOptions {
  const db = process.env.REDIS_DB ? Number(process.env.REDIS_DB) : undefined;
  return {
    host: config.REDIS_HOST,
    port: config.REDIS_PORT,
    ...(db !== undefined && !Number.isNaN(db) ? { db } : {}),
    maxRetriesPerRequest: null,
    lazyConnect: false,
    enableReadyCheck: true,
    enableAutoPipelining: true,
    connectTimeout: 5000,
    keepAlive: 15000,
    retryStrategy: (times: number) => Math.min(times * 100, 3000),
  };
}
