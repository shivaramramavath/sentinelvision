import { Module } from '@nestjs/common';
import { AlertsListCacheService } from './alerts-list-cache.service.js';
import { AlertsObjectCacheService } from './alerts-object-cache.service.js';

@Module({
  providers: [AlertsObjectCacheService, AlertsListCacheService],
  exports: [AlertsObjectCacheService, AlertsListCacheService],
})
export class AlertsCacheModule {}
