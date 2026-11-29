import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { SightingEntity } from '../../domain/entities/sighting.entity.js';
import { SIGHTINGS_CACHE_KEYS } from './sightings-cache.keys.js';

@Injectable()
export class SightingsObjectCacheService extends BaseObjectCacheService<SightingEntity> {
  protected readonly namespace = SIGHTINGS_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
