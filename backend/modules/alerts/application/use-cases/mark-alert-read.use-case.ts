import { Inject, Injectable, NotFoundException } from '@nestjs/common';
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

export interface MarkAlertReadInput {
  id: string;
  userId: string;
}

@Injectable()
export class MarkAlertReadUseCase extends BaseUseCase<
  MarkAlertReadInput,
  AlertDto
> {
  protected readonly useCaseName = 'MarkAlertReadUseCase';

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: INotificationRepository,
    private readonly mapper: NotificationMapper,
    private readonly listCache: AlertsListCacheService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {
    super();
  }

  protected async run(input: MarkAlertReadInput): Promise<AlertDto> {
    const updated = await this.repo.markRead(
      input.id,
      input.userId,
      new Date(),
    );
    if (!updated) {
      throw new NotFoundException(`Alert '${input.id}' not found`);
    }
    await Promise.all([
      this.redis.del(ALERTS_CACHE_KEYS.unreadKey(input.userId)).catch(() => 0),
      this.listCache.invalidateAll(),
    ]);
    return this.mapper.toDto(updated);
  }
}
