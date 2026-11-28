import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { CacheKeys } from '../cache/constants/cache-keys.js';
import type { ILock, LockHandle } from './lock.interface.js';
import { REDIS_CLIENT } from './redis.constants.js';

const RELEASE_LUA =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";
const EXTEND_LUA =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end";

@Injectable()
export class RedisLock implements ILock {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async acquire(name: string, ttlMs: number): Promise<LockHandle | null> {
    const key = CacheKeys.lock(name);
    const token = crypto.randomUUID();
    const res = await this.redis.set(key, token, 'PX', ttlMs, 'NX');
    if (res !== 'OK') return null;

    return {
      release: async (): Promise<void> => {
        await this.redis.eval(RELEASE_LUA, 1, key, token);
      },
      extend: async (nextTtlMs: number): Promise<boolean> => {
        const updated = await this.redis.eval(
          EXTEND_LUA,
          1,
          key,
          token,
          String(nextTtlMs),
        );
        return Number(updated) === 1;
      },
    };
  }
}
