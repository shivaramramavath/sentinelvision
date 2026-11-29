import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { JourneyEntity } from '../../domain/entities/journey.entity.js';
import { JOURNEYS_CACHE_KEYS } from './journeys-cache.keys.js';

@Injectable()
export class JourneysObjectCacheService extends BaseObjectCacheService<JourneyEntity> {
  protected readonly namespace = JOURNEYS_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
