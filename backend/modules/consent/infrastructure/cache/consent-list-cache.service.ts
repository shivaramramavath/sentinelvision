import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { CameraMapItemDto } from '../../../cameras/application/dto/camera.dto.js';

@Injectable()
export class ConsentListCacheService extends BaseListCacheService<
  CameraMapItemDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'consent:list';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
