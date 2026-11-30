import { Module } from '@nestjs/common';
import { ComplianceListCacheService } from './compliance-list-cache.service.js';
import { ComplianceObjectCacheService } from './compliance-object-cache.service.js';

@Module({
  providers: [ComplianceObjectCacheService, ComplianceListCacheService],
  exports: [ComplianceObjectCacheService, ComplianceListCacheService],
})
export class ComplianceCacheModule {}
