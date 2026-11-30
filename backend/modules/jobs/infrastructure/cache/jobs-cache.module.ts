import { Module } from '@nestjs/common';
import { JobsListCacheService } from './jobs-list-cache.service.js';
import { JobsObjectCacheService } from './jobs-object-cache.service.js';

@Module({
  providers: [JobsObjectCacheService, JobsListCacheService],
  exports: [JobsObjectCacheService, JobsListCacheService],
})
export class JobsCacheModule {}
