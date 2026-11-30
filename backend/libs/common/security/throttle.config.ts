import type { Redis } from 'ioredis';

export interface ThrottlePolicy {
  name: string;
  limit: number;
  ttlSec: number;
}

export const THROTTLE_POLICIES = {
  default: { name: 'default', limit: 120, ttlSec: 60 },
  auth: { name: 'auth', limit: 10, ttlSec: 60 },
  search: { name: 'search', limit: 20, ttlSec: 60 },
} as const satisfies Record<string, ThrottlePolicy>;

export interface ThrottleDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export class RedisRateLimiter {
  constructor(private readonly redis: Redis) {}

  async check(key: string, policy: ThrottlePolicy): Promise<ThrottleDecision> {
    const rkey = `throttle:${policy.name}:${key}`;
    const count = await this.redis.incr(rkey);
    if (count === 1) {
      await this.redis.expire(rkey, policy.ttlSec);
    }
    const ttl = await this.redis.ttl(rkey);
    const retryAfterSec = ttl > 0 ? ttl : policy.ttlSec;
    return {
      allowed: count <= policy.limit,
      remaining: Math.max(0, policy.limit - count),
      retryAfterSec,
    };
  }
}
