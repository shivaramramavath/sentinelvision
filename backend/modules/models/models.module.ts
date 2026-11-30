import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module.js';
import { ModelVersionMapper } from './application/mappers/model-version.mapper.js';
import { ModelMonitoringService } from './application/services/model-monitoring.service.js';
import { ModelsService } from './application/services/models.service.js';
import { ActivateModelUseCase } from './application/use-cases/activate-model.use-case.js';
import { ListModelsUseCase } from './application/use-cases/list-models.use-case.js';
import { RollbackModelUseCase } from './application/use-cases/rollback-model.use-case.js';
import { ModelsListCacheService } from './infrastructure/cache/models-list-cache.service.js';
import { ModelVersionRepository } from './infrastructure/repositories/model-version.repository.js';
import {
  ModelMetricDaily,
  ModelMetricDailySchema,
} from './infrastructure/schemas/model-metric-daily.schema.js';
import {
  ModelVersionDocument,
  ModelVersionSchema,
} from './infrastructure/schemas/model-version.schema.js';
import { MODEL_VERSION_REPOSITORY } from './models.tokens.js';
import { ModelsController } from './presentation/controllers/models.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ModelVersionDocument.name, schema: ModelVersionSchema },
      { name: ModelMetricDaily.name, schema: ModelMetricDailySchema },
    ]),
    AuditModule,
  ],
  controllers: [ModelsController],
  providers: [
    ModelVersionRepository,
    { provide: MODEL_VERSION_REPOSITORY, useExisting: ModelVersionRepository },
    ModelVersionMapper,
    ModelsListCacheService,
    ModelsService,
    ModelMonitoringService,
    ListModelsUseCase,
    ActivateModelUseCase,
    RollbackModelUseCase,
  ],
  exports: [
    MongooseModule,
    MODEL_VERSION_REPOSITORY,
    ModelsService,
    ModelMonitoringService,
    ListModelsUseCase,
    ActivateModelUseCase,
    RollbackModelUseCase,
  ],
})
export class ModelsModule {}
