import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { NOTIFICATION_REPOSITORY } from '../../alerts.tokens.js';
import type { INotificationRepository } from '../../domain/interfaces/notification-repository.interface.js';
import { ALERTS_CACHE_KEYS } from '../../infrastructure/cache/alerts-cache.keys.js';
import { AlertsListCacheService } from '../../infrastructure/cache/alerts-list-cache.service.js';

@Injectable()
export class MarkAllAlertsReadUseCase extends BaseUseCase<
  string,
  { updated: number }
> {
  protected readonly useCaseName = 'MarkAllAlertsReadUseCase';

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: INotificationRepository,
    private readonly listCache: AlertsListCacheService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {
    super();
  }

  protected async run(userId: string): Promise<{ updated: number }> {
    const updated = await this.repo.markAllRead(userId, new Date());
    await Promise.all([
      this.redis.del(ALERTS_CACHE_KEYS.unreadKey(userId)).catch(() => 0),
      this.listCache.invalidateAll(),
    ]);
    return { updated };
  }
}
