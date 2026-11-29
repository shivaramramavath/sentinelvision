import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { AlertDto } from '../../application/mappers/notification.mapper.js';
import { ALERTS_CACHE_KEYS } from './alerts-cache.keys.js';

@Injectable()
export class AlertsListCacheService extends BaseListCacheService<
  AlertDto[],
  Record<string, unknown>
> {
  protected readonly namespace = ALERTS_CACHE_KEYS.listNamespace;
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
