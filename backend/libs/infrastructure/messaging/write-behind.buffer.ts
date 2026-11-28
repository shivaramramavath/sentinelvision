import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { CacheKeys } from '../cache/constants/cache-keys.js';
import { REDIS_CLIENT } from '../redis/redis.constants.js';

export interface IWriteBehindBuffer {
  add(bufferName: string, field: string, delta?: number): Promise<number>;
  setField(bufferName: string, field: string, value: string): Promise<void>;
  drain(
    bufferName: string,
    handler: (entries: Record<string, string>) => Promise<void>,
  ): Promise<number>;
}

@Injectable()
export class WriteBehindBuffer implements IWriteBehindBuffer {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async add(bufferName: string, field: string, delta = 1): Promise<number> {
    return this.redis.hincrby(CacheKeys.buffer(bufferName), field, delta);
  }

  async setField(
    bufferName: string,
    field: string,
    value: string,
  ): Promise<void> {
    await this.redis.hset(CacheKeys.buffer(bufferName), field, value);
  }

  async drain(
    bufferName: string,
    handler: (entries: Record<string, string>) => Promise<void>,
  ): Promise<number> {
    const key = CacheKeys.buffer(bufferName);
    const processingKey = `${key}:processing`;

    // Recover leftover processing key if a previous drain crashed before DEL
    const processingExists = await this.redis.exists(processingKey);
    if (processingExists === 0) {
      const keyExists = await this.redis.exists(key);
      if (keyExists === 0) return 0;
      try {
        await this.redis.rename(key, processingKey);
      } catch (err) {
        // Race: key disappeared between EXISTS and RENAME
        if (err instanceof Error && err.message.includes('no such key')) {
          return 0;
        }
        throw err;
      }
    }

    const entries = await this.redis.hgetall(processingKey);
    const count = Object.keys(entries).length;
    if (count === 0) {
      await this.redis.del(processingKey);
      return 0;
    }

    await handler(entries);
    await this.redis.del(processingKey);
    return count;
  }
}
