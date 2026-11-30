import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { ReportDto } from '../../application/mappers/report.mapper.js';

@Injectable()
export class ReportsListCacheService extends BaseListCacheService<
  ReportDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'reports:list';
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
