import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { NOTIFICATION_REPOSITORY } from '../../alerts.tokens.js';
import type { INotificationRepository } from '../../domain/interfaces/notification-repository.interface.js';
import { ALERTS_CACHE_KEYS } from '../../infrastructure/cache/alerts-cache.keys.js';
import { AlertsListCacheService } from '../../infrastructure/cache/alerts-list-cache.service.js';
import {
  type AlertDto,
  NotificationMapper,
} from '../mappers/notification.mapper.js';

export interface ListAlertsInput {
  userId: string;
  unreadOnly?: boolean;
  cursor?: string;
  limit?: number;
}

export interface ListAlertsResult {
  items: AlertDto[];
  unreadCount: number;
}

@Injectable()
export class ListAlertsUseCase extends BaseUseCase<
  ListAlertsInput,
  ListAlertsResult
> {
  protected readonly useCaseName = 'ListAlertsUseCase';

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: INotificationRepository,
    private readonly mapper: NotificationMapper,
    private readonly listCache: AlertsListCacheService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {
    super();
  }

  protected async run(input: ListAlertsInput): Promise<ListAlertsResult> {
    const items = await this.listCache.getOrLoad(
      {
        userId: input.userId,
        unreadOnly: Boolean(input.unreadOnly),
        cursor: input.cursor ?? '',
        limit: input.limit ?? 20,
      },
      async () => {
        const rows = await this.repo.listForUser(input);
        return rows.map((r) => this.mapper.toDto(r));
      },
    );

    const unreadKey = ALERTS_CACHE_KEYS.unreadKey(input.userId);
    const cachedUnread = await this.redis.get(unreadKey).catch(() => null);
    let unreadCount: number;
    if (cachedUnread !== null && !Number.isNaN(Number(cachedUnread))) {
      unreadCount = Number(cachedUnread);
    } else {
      unreadCount = await this.repo.countUnread(input.userId);
      await this.redis
        .set(unreadKey, String(unreadCount), 'EX', 30)
        .catch(() => undefined);
    }

    return { items, unreadCount };
  }
}
