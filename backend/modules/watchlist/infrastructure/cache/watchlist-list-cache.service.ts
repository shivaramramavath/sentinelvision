import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';

export interface WatchlistEntryDto {
  caseId: string;
  caseNumber: string;
  personName: string;
  status: string;
  priority: string;
  enrolledReferenceCount: number;
}

@Injectable()
export class WatchlistListCacheService extends BaseListCacheService<
  WatchlistEntryDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'watchlist';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
