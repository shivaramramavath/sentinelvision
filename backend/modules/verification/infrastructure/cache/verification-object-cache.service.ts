import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { VerificationSettingsEntity } from '../../domain/entities/verification-settings.entity.js';
import { VERIFICATION_CACHE_KEYS } from './verification-cache.keys.js';

@Injectable()
export class VerificationObjectCacheService extends BaseObjectCacheService<VerificationSettingsEntity> {
  protected readonly namespace = VERIFICATION_CACHE_KEYS.objectNamespace;
  protected readonly ttlSec = 60;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
