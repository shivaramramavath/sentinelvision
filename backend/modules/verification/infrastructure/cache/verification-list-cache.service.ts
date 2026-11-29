import { Inject, Injectable } from '@nestjs/common';
import { BaseListCacheService } from '../../../../libs/infrastructure/cache/base/base-list-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import { VERIFICATION_CACHE_KEYS } from './verification-cache.keys.js';

@Injectable()
export class VerificationListCacheService extends BaseListCacheService<
  unknown[],
  Record<string, unknown>
> {
  protected readonly namespace = VERIFICATION_CACHE_KEYS.listNamespace;
  protected readonly ttlSec = 30;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
