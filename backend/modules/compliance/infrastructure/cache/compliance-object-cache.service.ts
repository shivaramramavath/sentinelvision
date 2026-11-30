import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { DataRequestDto } from '../../application/mappers/data-request.mapper.js';

@Injectable()
export class ComplianceObjectCacheService extends BaseObjectCacheService<DataRequestDto> {
  protected readonly namespace = 'compliance:request';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
