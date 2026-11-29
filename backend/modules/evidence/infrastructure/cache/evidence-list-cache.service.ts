import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { EvidenceEntity } from '../../domain/entities/evidence.entity.js';
import { EVIDENCE_CACHE_KEYS } from './evidence-cache.keys.js';

@Injectable()
export class EvidenceListCacheService extends BaseListCacheService<
  EvidenceEntity[],
  Record<string, unknown>
> {
  protected readonly namespace = EVIDENCE_CACHE_KEYS.listNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
