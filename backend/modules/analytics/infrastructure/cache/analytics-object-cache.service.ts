import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { OverviewDto } from '../../domain/interfaces/overview-provider.interface.js';
import { ANALYTICS_CACHE_KEYS } from './analytics-cache.keys.js';

@Injectable()
export class AnalyticsObjectCacheService extends BaseObjectCacheService<OverviewDto> {
  protected readonly namespace = ANALYTICS_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 15;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
