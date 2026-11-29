import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { VectorModule } from '../../libs/infrastructure/external/vector/vector.module.js';
import { MlClientModule } from '../../libs/infrastructure/ml/ml.module.js';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { CandidatesModule } from '../candidates/candidates.module.js';
import { EvidenceModule } from '../evidence/evidence.module.js';
import { ReferencesModule } from '../references/references.module.js';
import { SightingsModule } from '../sightings/sightings.module.js';
import { CalibrationLabelMapper } from './application/mappers/calibration-label.mapper.js';
import { ProcessHardNegativeUseCase } from './application/use-cases/process-hard-negative.use-case.js';
import { ProcessPromotionUseCase } from './application/use-cases/process-promotion.use-case.js';
import { CALIBRATION_LABEL_REPOSITORY } from './feedback.tokens.js';
import { CalibrationLabelRepository } from './infrastructure/repositories/calibration-label.repository.js';
import {
  CalibrationLabel,
  CalibrationLabelSchema,
} from './infrastructure/schemas/calibration-label.schema.js';

@Module({
  imports: [
    VectorModule,
    MlClientModule,
    StorageModule,
    CandidatesModule,
    EvidenceModule,
    ReferencesModule,
    SightingsModule,
    MongooseModule.forFeature([
      { name: CalibrationLabel.name, schema: CalibrationLabelSchema },
    ]),
  ],
  providers: [
    CalibrationLabelMapper,
    {
      provide: CALIBRATION_LABEL_REPOSITORY,
      useClass: CalibrationLabelRepository,
    },
    ProcessHardNegativeUseCase,
    ProcessPromotionUseCase,
  ],
  exports: [
    CALIBRATION_LABEL_REPOSITORY,
    ProcessHardNegativeUseCase,
    ProcessPromotionUseCase,
  ],
})
export class FeedbackModule {}
