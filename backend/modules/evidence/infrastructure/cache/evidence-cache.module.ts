import { Module } from '@nestjs/common';
import { EvidenceListCacheService } from './evidence-list-cache.service.js';
import { EvidenceObjectCacheService } from './evidence-object-cache.service.js';

@Module({
  providers: [EvidenceObjectCacheService, EvidenceListCacheService],
  exports: [EvidenceObjectCacheService, EvidenceListCacheService],
})
export class EvidenceCacheModule {}
