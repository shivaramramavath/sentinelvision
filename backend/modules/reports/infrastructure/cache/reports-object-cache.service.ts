import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { ReportDto } from '../../application/mappers/report.mapper.js';

@Injectable()
export class ReportsObjectCacheService extends BaseObjectCacheService<ReportDto> {
  protected readonly namespace = 'reports:item';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
