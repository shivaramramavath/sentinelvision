import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { DataRequestDto } from '../../application/mappers/data-request.mapper.js';

@Injectable()
export class ComplianceListCacheService extends BaseListCacheService<
  DataRequestDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'compliance:list';
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
