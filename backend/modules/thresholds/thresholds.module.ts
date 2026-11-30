import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ThresholdProfileMapper } from './application/mappers/threshold-profile.mapper.js';
import { ThresholdsService } from './application/services/thresholds.service.js';
import { GetThresholdsUseCase } from './application/use-cases/get-thresholds.use-case.js';
import { ThresholdsListCacheService } from './infrastructure/cache/thresholds-list-cache.service.js';
import { ThresholdProfileRepository } from './infrastructure/repositories/threshold-profile.repository.js';
import {
  ThresholdProfileDocument,
  ThresholdProfileSchema,
} from './infrastructure/schemas/threshold-profile.schema.js';
import { AdminThresholdsController } from './presentation/controllers/admin-thresholds.controller.js';
import { ThresholdsController } from './presentation/controllers/thresholds.controller.js';
import { THRESHOLD_PROFILE_REPOSITORY } from './thresholds.tokens.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ThresholdProfileDocument.name, schema: ThresholdProfileSchema },
    ]),
  ],
  controllers: [ThresholdsController, AdminThresholdsController],
  providers: [
    ThresholdProfileMapper,
    ThresholdProfileRepository,
    {
      provide: THRESHOLD_PROFILE_REPOSITORY,
      useExisting: ThresholdProfileRepository,
    },
    ThresholdsListCacheService,
    ThresholdsService,
    GetThresholdsUseCase,
  ],
  exports: [
    THRESHOLD_PROFILE_REPOSITORY,
    ThresholdsService,
    GetThresholdsUseCase,
  ],
})
export class ThresholdsModule {}
