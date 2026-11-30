import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { TrainingDatasetDto } from '../../domain/interfaces/learning-policies.interface.js';

@Injectable()
export class LearningObjectCacheService extends BaseObjectCacheService<TrainingDatasetDto> {
  protected readonly namespace = 'learning:dataset';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
