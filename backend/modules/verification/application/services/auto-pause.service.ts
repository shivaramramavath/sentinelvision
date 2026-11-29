import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { VERIFICATION_PAUSED_EVENT } from '../../domain/events/verification.events.js';
import type {
  AutoPauseState,
  IAutoPauseService,
} from '../../domain/interfaces/verification-policy.interface.js';
import type { IVerificationSettingsRepository } from '../../domain/interfaces/verification-settings-repository.interface.js';
import { VERIFICATION_CACHE_KEYS } from '../../infrastructure/cache/verification-cache.keys.js';
import { VERIFICATION_SETTINGS_REPOSITORY } from '../../verification.tokens.js';

const MIN_SAMPLES_BEFORE_PAUSE = 10;

@Injectable()
export class AutoPauseService implements IAutoPauseService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(VERIFICATION_SETTINGS_REPOSITORY)
    private readonly settingsRepo: IVerificationSettingsRepository,
    private readonly events: EventEmitter2,
  ) {}

  async getState(): Promise<AutoPauseState> {
    const raw = await this.redis
      .get(VERIFICATION_CACHE_KEYS.pausedKey)
      .catch(() => null);
    if (!raw) {
      return { paused: false };
    }
    try {
      const parsed = JSON.parse(raw) as AutoPauseState;
      return { paused: true, ...parsed };
    } catch {
      return { paused: true, reason: raw };
    }
  }

  async recordOutcome(overridden: boolean): Promise<AutoPauseState> {
    const settings = await this.settingsRepo.getSingleton();
    const key = VERIFICATION_CACHE_KEYS.overridesKey;
    await this.redis.lpush(key, overridden ? '1' : '0');
    await this.redis.ltrim(key, 0, settings.overrideWindow - 1);

    const items = await this.redis.lrange(key, 0, settings.overrideWindow - 1);
    if (items.length >= MIN_SAMPLES_BEFORE_PAUSE) {
      const overrides = items.filter((v) => v === '1').length;
      const rate = overrides / items.length;
      if (rate > settings.overrideRateLimit) {
        const reason = `Override rate ${(rate * 100).toFixed(1)}% exceeded limit ${(settings.overrideRateLimit * 100).toFixed(1)}%`;
        await this.pause(reason, rate);
        return { paused: true, reason, overrideRate: rate };
      }
    }
    return this.getState();
  }

  async pause(reason: string, overrideRate?: number): Promise<void> {
    const payload: AutoPauseState = {
      paused: true,
      reason,
      pausedAt: new Date().toISOString(),
      ...(overrideRate !== undefined ? { overrideRate } : {}),
    };
    await this.redis.set(
      VERIFICATION_CACHE_KEYS.pausedKey,
      JSON.stringify(payload),
    );
    this.events.emit(VERIFICATION_PAUSED_EVENT, {
      reason,
      overrideRate,
      ts: payload.pausedAt,
    });
  }

  async resume(): Promise<void> {
    await this.redis.del(VERIFICATION_CACHE_KEYS.pausedKey);
    await this.redis.del(VERIFICATION_CACHE_KEYS.overridesKey);
  }
}
