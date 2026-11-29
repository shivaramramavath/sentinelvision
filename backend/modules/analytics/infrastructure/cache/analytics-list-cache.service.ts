import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import { ANALYTICS_CACHE_KEYS } from './analytics-cache.keys.js';

@Injectable()
export class AnalyticsListCacheService extends BaseListCacheService<
  unknown[],
  Record<string, unknown>
> {
  protected readonly namespace = ANALYTICS_CACHE_KEYS.listNamespace;
  protected readonly ttlSec = 15;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
