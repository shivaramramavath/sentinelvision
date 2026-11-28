import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { TopologyEdgeDto } from '../../application/dto/topology-edge.dto.js';

@Injectable()
export class TopologyListCacheService extends BaseListCacheService<
  TopologyEdgeDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'topology';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
