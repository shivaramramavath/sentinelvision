import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { PaginatedCasesDto } from '../../application/dto/case.dto.js';

@Injectable()
export class CasesListCacheService extends BaseListCacheService<
  PaginatedCasesDto,
  Record<string, unknown>
> {
  protected readonly namespace = 'cases:list';
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
