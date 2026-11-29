import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { CandidateEntity } from '../../domain/entities/candidate.entity.js';
import { CANDIDATES_CACHE_KEYS } from './candidates-cache.keys.js';

@Injectable()
export class CandidatesObjectCacheService extends BaseObjectCacheService<CandidateEntity> {
  protected readonly namespace = CANDIDATES_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
