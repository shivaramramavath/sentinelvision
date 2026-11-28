import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { CacheKeys } from './constants/cache-keys.js';
import type { ICache } from './interfaces/cache-service.interface.js';

@Injectable()
export class RedisCache implements ICache {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  }

  async set<T>(key: string, value: T, ttlSec?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (ttlSec !== undefined && ttlSec > 0) {
      await this.redis.set(key, serialized, 'EX', ttlSec);
    } else {
      await this.redis.set(key, serialized);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.redis.del(...keys);
  }

  async remember<T>(
    key: string,
    ttlSec: number,
    load: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const lockKey = CacheKeys.lock(`cache:${key}`);
    const token = crypto.randomUUID();
    const acquired = await this.redis.set(lockKey, token, 'PX', 5000, 'NX');

    if (acquired === 'OK') {
      try {
        const doubleCheck = await this.get<T>(key);
        if (doubleCheck !== null) return doubleCheck;

        const value = await load();
        await this.set(key, value, ttlSec);
        return value;
      } finally {
        const lua =
          "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";
        await this.redis.eval(lua, 1, lockKey, token);
      }
    }

    // Stampede wait: poll briefly for the lock holder to populate cache
    for (let attempt = 0; attempt < 40; attempt++) {
      await new Promise((r) => setTimeout(r, 25));
      const retry = await this.get<T>(key);
      if (retry !== null) return retry;
    }

    const fallback = await load();
    await this.set(key, fallback, ttlSec);
    return fallback;
  }

  async delByPrefix(prefix: string): Promise<number> {
    let cursor = '0';
    let deleted = 0;
    do {
      const [nextCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        `${prefix}*`,
        'COUNT',
        100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await this.redis.del(...keys);
      }
    } while (cursor !== '0');
    return deleted;
  }

  async incr(key: string, by = 1, ttlSec?: number): Promise<number> {
    const val = await this.redis.incrby(key, by);
    if (ttlSec !== undefined && ttlSec > 0) {
      await this.redis.expire(key, ttlSec);
    }
    return val;
  }

  async setNx(key: string, value: string, ttlSec: number): Promise<boolean> {
    const res = await this.redis.set(key, value, 'EX', ttlSec, 'NX');
    return res === 'OK';
  }
}
