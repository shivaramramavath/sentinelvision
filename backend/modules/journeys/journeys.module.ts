import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SightingsModule } from '../sightings/sightings.module.js';
import { JourneyRecomputeListener } from './application/listeners/journey-recompute.listener.js';
import { JourneyMapper } from './application/mappers/journey.mapper.js';
import { ViterbiJourney } from './application/services/viterbi.strategy.js';
import { ComputeJourneyUseCase } from './application/use-cases/compute-journey.use-case.js';
import { GetJourneyUseCase } from './application/use-cases/get-journey.use-case.js';
import { JourneysCacheModule } from './infrastructure/cache/journeys-cache.module.js';
import { JourneyRepository } from './infrastructure/repositories/journey.repository.js';
import {
  Journey,
  JourneySchema,
} from './infrastructure/schemas/journey.schema.js';
import { JOURNEY_REPOSITORY, JOURNEY_STRATEGY } from './journeys.tokens.js';
import { JourneysController } from './presentation/controllers/journeys.controller.js';

@Module({
  imports: [
    JourneysCacheModule,
    SightingsModule,
    MongooseModule.forFeature([{ name: Journey.name, schema: JourneySchema }]),
  ],
  controllers: [JourneysController],
  providers: [
    JourneyMapper,
    { provide: JOURNEY_REPOSITORY, useClass: JourneyRepository },
    { provide: JOURNEY_STRATEGY, useClass: ViterbiJourney },
    JourneyRecomputeListener,
    ComputeJourneyUseCase,
    GetJourneyUseCase,
  ],
  exports: [
    JOURNEY_REPOSITORY,
    JOURNEY_STRATEGY,
    ComputeJourneyUseCase,
    GetJourneyUseCase,
  ],
})
export class JourneysModule {}
