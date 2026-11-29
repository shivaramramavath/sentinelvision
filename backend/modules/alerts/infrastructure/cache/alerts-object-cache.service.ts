import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { NotificationEntity } from '../../domain/entities/notification.entity.js';
import { ALERTS_CACHE_KEYS } from './alerts-cache.keys.js';

@Injectable()
export class AlertsObjectCacheService extends BaseObjectCacheService<NotificationEntity> {
  protected readonly namespace = ALERTS_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
