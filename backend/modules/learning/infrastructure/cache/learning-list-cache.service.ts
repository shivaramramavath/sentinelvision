import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { TrainingDatasetDto } from '../../domain/interfaces/learning-policies.interface.js';

@Injectable()
export class LearningListCacheService extends BaseListCacheService<
  TrainingDatasetDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'learning:list';
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
