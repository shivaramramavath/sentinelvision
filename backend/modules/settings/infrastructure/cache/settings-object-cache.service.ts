import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { SystemSettingsBundle } from '../../domain/interfaces/system-setting-repository.interface.js';

@Injectable()
export class SettingsObjectCacheService extends BaseObjectCacheService<SystemSettingsBundle> {
  protected readonly namespace = 'settings:bundle';
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
