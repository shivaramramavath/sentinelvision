import { Global, Module } from '@nestjs/common';
import { CACHE_SERVICE } from './interfaces/cache-service.interface.js';
import { RedisCache } from './redis-cache.service.js';

@Global()
@Module({
  providers: [
    RedisCache,
    {
      provide: CACHE_SERVICE,
      useExisting: RedisCache,
    },
  ],
  exports: [CACHE_SERVICE, RedisCache],
})
export class CacheModule {}
