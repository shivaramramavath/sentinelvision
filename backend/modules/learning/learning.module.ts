import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LearningCacheListener } from './application/listeners/learning-cache.listener.js';
import { TrainingDatasetMapper } from './application/mappers/training-dataset.mapper.js';
import { DatasetBuilderService } from './application/services/dataset-builder.service.js';
import { GoldLabelPolicy } from './application/services/gold-label.policy.js';
import { TrainingPermissionService } from './application/services/training-permission.service.js';
import { BuildDatasetUseCase } from './application/use-cases/build-dataset.use-case.js';
import { GetLearningSummaryUseCase } from './application/use-cases/get-learning-summary.use-case.js';
import { SetAllowTrainingUseCase } from './application/use-cases/set-allow-training.use-case.js';
import { LearningCacheModule } from './infrastructure/cache/learning-cache.module.js';
import { TrainingDatasetRepository } from './infrastructure/repositories/training-dataset.repository.js';
import {
  TrainingDataset,
  TrainingDatasetSchema,
} from './infrastructure/schemas/training-dataset.schema.js';
import {
  DATASET_BUILDER,
  GOLD_LABEL_POLICY,
  TRAINING_DATASET_REPOSITORY,
} from './learning.tokens.js';
import { LearningController } from './presentation/controllers/learning.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TrainingDataset.name, schema: TrainingDatasetSchema },
    ]),
    LearningCacheModule,
  ],
  controllers: [LearningController],
  providers: [
    TrainingDatasetMapper,
    TrainingDatasetRepository,
    {
      provide: TRAINING_DATASET_REPOSITORY,
      useExisting: TrainingDatasetRepository,
    },
    GoldLabelPolicy,
    { provide: GOLD_LABEL_POLICY, useExisting: GoldLabelPolicy },
    DatasetBuilderService,
    { provide: DATASET_BUILDER, useExisting: DatasetBuilderService },
    TrainingPermissionService,
    SetAllowTrainingUseCase,
    BuildDatasetUseCase,
    GetLearningSummaryUseCase,
    LearningCacheListener,
  ],
  exports: [
    TrainingDatasetMapper,
    TRAINING_DATASET_REPOSITORY,
    GOLD_LABEL_POLICY,
    DATASET_BUILDER,
    TrainingPermissionService,
    BuildDatasetUseCase,
    GetLearningSummaryUseCase,
    SetAllowTrainingUseCase,
  ],
})
export class LearningModule {}
