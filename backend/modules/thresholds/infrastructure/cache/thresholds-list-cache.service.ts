import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { ThresholdProfileDto } from '../../application/dto/threshold-profile.dto.js';

@Injectable()
export class ThresholdsListCacheService extends BaseListCacheService<
  ThresholdProfileDto,
  Record<string, unknown>
> {
  protected readonly namespace = 'thresholds:default';
  protected readonly ttlSec = 120;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
