import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { JobStatusDto } from '../../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class JobsObjectCacheService extends BaseObjectCacheService<JobStatusDto> {
  protected readonly namespace = 'jobs:status';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
