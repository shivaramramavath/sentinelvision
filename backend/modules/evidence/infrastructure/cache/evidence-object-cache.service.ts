import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { EvidenceEntity } from '../../domain/entities/evidence.entity.js';
import { EVIDENCE_CACHE_KEYS } from './evidence-cache.keys.js';

@Injectable()
export class EvidenceObjectCacheService extends BaseObjectCacheService<EvidenceEntity> {
  protected readonly namespace = EVIDENCE_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
