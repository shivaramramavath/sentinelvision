import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { ReferenceImageEntity } from '../../domain/entities/reference-image.entity.js';

@Injectable()
export class ReferencesObjectCacheService extends BaseObjectCacheService<ReferenceImageEntity> {
  protected readonly namespace = 'references';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
