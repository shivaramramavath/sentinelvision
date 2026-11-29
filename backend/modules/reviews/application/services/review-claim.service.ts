import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';

const CLAIM_TTL_SEC = 120;

export interface ReviewClaimInfo {
  targetId: string;
  userId: string;
  claimedAt: string;
}

@Injectable()
export class ReviewClaimService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async claim(targetId: string, userId: string): Promise<ReviewClaimInfo> {
    const info: ReviewClaimInfo = {
      targetId,
      userId,
      claimedAt: new Date().toISOString(),
    };
    await this.redis.set(
      `reviewclaim:${targetId}`,
      JSON.stringify(info),
      'EX',
      CLAIM_TTL_SEC,
    );
    return info;
  }

  async getClaim(targetId: string): Promise<ReviewClaimInfo | null> {
    const raw = await this.redis
      .get(`reviewclaim:${targetId}`)
      .catch(() => null);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ReviewClaimInfo;
    } catch {
      return null;
    }
  }
}
