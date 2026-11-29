import { Module } from '@nestjs/common';
import { JourneysObjectCacheService } from './journeys-object-cache.service.js';

@Module({
  providers: [JourneysObjectCacheService],
  exports: [JourneysObjectCacheService],
})
export class JourneysCacheModule {}
