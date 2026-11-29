import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { ModelVersionDto } from '../../application/dto/model-version.dto.js';

@Injectable()
export class ModelsListCacheService extends BaseListCacheService<
  ModelVersionDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'models:list';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
