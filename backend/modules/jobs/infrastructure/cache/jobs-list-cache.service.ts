import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { JobStatusDto } from '../../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class JobsListCacheService extends BaseListCacheService<
  JobStatusDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'jobs:list';
  protected readonly ttlSec = 15;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
