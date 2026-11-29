import { Module } from '@nestjs/common';
import { AnalyticsListCacheService } from './analytics-list-cache.service.js';
import { AnalyticsObjectCacheService } from './analytics-object-cache.service.js';

@Module({
  providers: [AnalyticsObjectCacheService, AnalyticsListCacheService],
  exports: [AnalyticsObjectCacheService, AnalyticsListCacheService],
})
export class AnalyticsCacheModule {}
