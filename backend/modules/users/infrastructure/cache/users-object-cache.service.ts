import { Inject, Injectable } from '@nestjs/common';
import { BaseObjectCacheService } from '../../../../libs/infrastructure/cache/base/base-object-cache.service.js';
import {
  CACHE_SERVICE,
  type ICache,
} from '../../../../libs/infrastructure/cache/interfaces/cache-service.interface.js';
import type { UserDto } from '../../application/dto/user.dto.js';

@Injectable()
export class UsersObjectCacheService extends BaseObjectCacheService<UserDto> {
  protected readonly namespace = 'users';
  protected readonly ttlSec = 300;

  constructor(@Inject(CACHE_SERVICE) cache: ICache) {
    super(cache);
  }
}
