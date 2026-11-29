import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { SightingDto } from '../../application/mappers/sighting.mapper.js';
import { SIGHTINGS_CACHE_KEYS } from './sightings-cache.keys.js';

@Injectable()
export class SightingsListCacheService extends BaseListCacheService<
  SightingDto[],
  Record<string, unknown>
> {
  protected readonly namespace = SIGHTINGS_CACHE_KEYS.listNamespace;
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
