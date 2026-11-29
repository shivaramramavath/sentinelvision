import { Module } from '@nestjs/common';
import { CandidatesListCacheService } from './candidates-list-cache.service.js';
import { CandidatesObjectCacheService } from './candidates-object-cache.service.js';

@Module({
  providers: [CandidatesObjectCacheService, CandidatesListCacheService],
  exports: [CandidatesObjectCacheService, CandidatesListCacheService],
})
export class CandidatesCacheModule {}
