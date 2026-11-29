import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { CameraConsentStatusDto } from '../../application/dto/consent.dto.js';

@Injectable()
export class ConsentObjectCacheService extends BaseObjectCacheService<CameraConsentStatusDto> {
  protected readonly namespace = 'consent';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
