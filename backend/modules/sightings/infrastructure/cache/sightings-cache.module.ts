import { Module } from '@nestjs/common';
import { SightingsListCacheService } from './sightings-list-cache.service.js';
import { SightingsObjectCacheService } from './sightings-object-cache.service.js';

@Module({
  providers: [SightingsObjectCacheService, SightingsListCacheService],
  exports: [SightingsObjectCacheService, SightingsListCacheService],
})
export class SightingsCacheModule {}
