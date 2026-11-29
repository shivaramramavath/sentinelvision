import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { ReferenceImageEntity } from '../../domain/entities/reference-image.entity.js';

@Injectable()
export class ReferencesListCacheService extends BaseListCacheService<
  ReferenceImageEntity[],
  Record<string, unknown>
> {
  protected readonly namespace = 'references:list';
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
