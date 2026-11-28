import { Injectable } from '@nestjs/common';
import { RedisHealthIndicatorService } from '../../../infrastructure/redis/redis.health.js';
import type { IHealthProbe, ProbeResult } from './health-probe.interface.js';

@Injectable()
export class RedisHealthProbe implements IHealthProbe {
  readonly name = 'redis' as const;

  constructor(private readonly redisHealth: RedisHealthIndicatorService) {}

  async check(): Promise<ProbeResult> {
    const start = Date.now();
    try {
      await Promise.race([
        this.redisHealth.ping(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Redis PING timeout')), 2000),
        ),
      ]);
      return { ok: true, latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
