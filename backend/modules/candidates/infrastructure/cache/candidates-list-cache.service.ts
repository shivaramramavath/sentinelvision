import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { CandidateDto } from '../../application/mappers/candidate.mapper.js';
import { CANDIDATES_CACHE_KEYS } from './candidates-cache.keys.js';

@Injectable()
export class CandidatesListCacheService extends BaseListCacheService<
  CandidateDto[],
  Record<string, unknown>
> {
  protected readonly namespace = CANDIDATES_CACHE_KEYS.listNamespace;
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
