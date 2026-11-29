import { Module } from '@nestjs/common';
import { TrailSyncProcessor } from './infrastructure/messaging/processors/trail-sync.processor.js';
import { SightingsModule } from './sightings.module.js';

@Module({
  imports: [SightingsModule],
  providers: [TrailSyncProcessor],
  exports: [TrailSyncProcessor],
})
export class SightingsQueueModule {}
