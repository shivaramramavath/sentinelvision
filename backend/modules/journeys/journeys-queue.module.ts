import { Module } from '@nestjs/common';
import { JourneyProcessor } from './infrastructure/messaging/processors/journey.processor.js';
import { JourneysModule } from './journeys.module.js';

@Module({
  imports: [JourneysModule],
  providers: [JourneyProcessor],
  exports: [JourneyProcessor],
})
export class JourneysQueueModule {}
