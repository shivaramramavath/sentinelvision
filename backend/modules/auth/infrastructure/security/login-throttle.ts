import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { sha256Hex } from './token.js';

const MAX_FAILURES = 5;
const LOCK_TTL_SEC = 15 * 60; // 15 minutes

export interface ILoginThrottle {
  isLocked(email: string, ip: string): Promise<boolean>;
  recordFailure(email: string, ip: string): Promise<void>;
  reset(email: string, ip: string): Promise<void>;
}

@Injectable()
export class LoginThrottleService implements ILoginThrottle {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  private emailKey(email: string): string {
    return `login:fail:email:${sha256Hex(email.trim().toLowerCase())}`;
  }

  private ipKey(ip: string): string {
    return `login:fail:ip:${ip}`;
  }

  async isLocked(email: string, ip: string): Promise<boolean> {
    const [emailCount, ipCount] = await Promise.all([
      this.redis.get(this.emailKey(email)),
      this.redis.get(this.ipKey(ip)),
    ]);
    return (
      Number(emailCount ?? 0) >= MAX_FAILURES ||
      Number(ipCount ?? 0) >= MAX_FAILURES
    );
  }

  async recordFailure(email: string, ip: string): Promise<void> {
    const eKey = this.emailKey(email);
    const iKey = this.ipKey(ip);
    const pipeline = this.redis.multi();
    pipeline.incr(eKey);
    pipeline.expire(eKey, LOCK_TTL_SEC);
    pipeline.incr(iKey);
    pipeline.expire(iKey, LOCK_TTL_SEC);
    await pipeline.exec();
  }

  async reset(email: string, ip: string): Promise<void> {
    await this.redis.del(this.emailKey(email), this.ipKey(ip));
  }
}
