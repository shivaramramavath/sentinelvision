import { Module } from '@nestjs/common';
import { ReportsListCacheService } from './reports-list-cache.service.js';
import { ReportsObjectCacheService } from './reports-object-cache.service.js';

@Module({
  providers: [ReportsObjectCacheService, ReportsListCacheService],
  exports: [ReportsObjectCacheService, ReportsListCacheService],
})
export class ReportsCacheModule {}
