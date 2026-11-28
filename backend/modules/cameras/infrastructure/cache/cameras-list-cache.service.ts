import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import { CACHE_SERVICE } from '../../../../libs/infrastructure/cache/constants/cache-keys.js';
import type { ICache } from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { CameraMapItemDto } from '../../application/dto/camera.dto.js';

@Injectable()
export class CamerasListCacheService extends BaseListCacheService<
  CameraMapItemDto[],
  Record<string, unknown>
> {
  protected readonly namespace = 'cameras';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
