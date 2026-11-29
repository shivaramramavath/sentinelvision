import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { CamerasModule } from '../cameras/cameras.module.js';
import { SightingCacheListener } from './application/listeners/sighting-cache.listener.js';
import { SightingTrailListener } from './application/listeners/sighting-trail.listener.js';
import { SightingImageMapper } from './application/mappers/sighting-image.mapper.js';
import { SightingMapper } from './application/mappers/sighting.mapper.js';
import { DwellMergeService } from './application/services/dwell-merge.service.js';
import { SightingImageService } from './application/services/sighting-image.service.js';
import { SightingService } from './application/services/sighting.service.js';
import { GetSightingImageUrlUseCase } from './application/use-cases/get-sighting-image-url.use-case.js';
import { GetSightingUseCase } from './application/use-cases/get-sighting.use-case.js';
import { ListSightingsUseCase } from './application/use-cases/list-sightings.use-case.js';
import { MergeIntoSightingUseCase } from './application/use-cases/merge-into-sighting.use-case.js';
import { FiveMinuteDwellMergePolicy } from './domain/interfaces/dwell-merge-policy.interface.js';
import { SightingsCacheModule } from './infrastructure/cache/sightings-cache.module.js';
import { SightingsPublisher } from './infrastructure/messaging/publishers/sightings.publisher.js';
import { SightingImageRepository } from './infrastructure/repositories/sighting-image.repository.js';
import { SightingRepository } from './infrastructure/repositories/sighting.repository.js';
import {
  SightingImage,
  SightingImageSchema,
} from './infrastructure/schemas/sighting-image.schema.js';
import {
  Sighting,
  SightingSchema,
} from './infrastructure/schemas/sighting.schema.js';
import { SightingsController } from './presentation/controllers/sightings.controller.js';
import {
  DWELL_MERGE_POLICY,
  SIGHTING_IMAGE_REPOSITORY,
  SIGHTING_IMAGE_SERVICE,
  SIGHTING_REPOSITORY,
} from './sightings.tokens.js';

@Module({
  imports: [
    SightingsCacheModule,
    CamerasModule,
    StorageModule,
    MongooseModule.forFeature([
      { name: Sighting.name, schema: SightingSchema },
      { name: SightingImage.name, schema: SightingImageSchema },
    ]),
  ],
  controllers: [SightingsController],
  providers: [
    SightingMapper,
    SightingImageMapper,
    SightingsPublisher,
    SightingCacheListener,
    SightingTrailListener,
    { provide: SIGHTING_REPOSITORY, useClass: SightingRepository },
    { provide: SIGHTING_IMAGE_REPOSITORY, useClass: SightingImageRepository },
    { provide: DWELL_MERGE_POLICY, useClass: FiveMinuteDwellMergePolicy },
    { provide: SIGHTING_IMAGE_SERVICE, useClass: SightingImageService },
    DwellMergeService,
    SightingService,
    MergeIntoSightingUseCase,
    ListSightingsUseCase,
    GetSightingUseCase,
    GetSightingImageUrlUseCase,
  ],
  exports: [
    SIGHTING_REPOSITORY,
    SIGHTING_IMAGE_REPOSITORY,
    SIGHTING_IMAGE_SERVICE,
    SightingMapper,
    SightingImageMapper,
    DwellMergeService,
    SightingService,
    MergeIntoSightingUseCase,
  ],
})
export class SightingsModule {}
