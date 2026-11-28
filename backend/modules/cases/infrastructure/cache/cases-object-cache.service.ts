import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { CaseEntity } from '../../domain/entities/case.entity.js';

@Injectable()
export class CasesObjectCacheService extends BaseObjectCacheService<CaseEntity> {
  protected readonly namespace = 'cases';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
