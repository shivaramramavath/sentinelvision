import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DataRequestMapper } from './application/mappers/data-request.mapper.js';
import { AccessReviewService } from './application/services/access-review.service.js';
import { ConfigRetentionPolicy } from './application/services/config-retention.policy.js';
import { RetentionPurgeService } from './application/services/retention-purge.service.js';
import { CreateDataRequestUseCase } from './application/use-cases/create-data-request.use-case.js';
import { RunRetentionUseCase } from './application/use-cases/run-retention.use-case.js';
import { SetLegalHoldUseCase } from './application/use-cases/set-legal-hold.use-case.js';
import { UpdateDataRequestUseCase } from './application/use-cases/update-data-request.use-case.js';
import {
  DATA_REQUEST_REPOSITORY,
  RETENTION_POLICY,
} from './compliance.tokens.js';
import { ComplianceCacheModule } from './infrastructure/cache/compliance-cache.module.js';
import { DataRequestRepository } from './infrastructure/repositories/data-request.repository.js';
import {
  DataRequest,
  DataRequestSchema,
} from './infrastructure/schemas/data-request.schema.js';
import { ComplianceController } from './presentation/controllers/compliance.controller.js';

@Module({
  imports: [
    ComplianceCacheModule,
    MongooseModule.forFeature([
      { name: DataRequest.name, schema: DataRequestSchema },
    ]),
  ],
  controllers: [ComplianceController],
  providers: [
    DataRequestMapper,
    DataRequestRepository,
    {
      provide: DATA_REQUEST_REPOSITORY,
      useExisting: DataRequestRepository,
    },
    ConfigRetentionPolicy,
    { provide: RETENTION_POLICY, useExisting: ConfigRetentionPolicy },
    RetentionPurgeService,
    AccessReviewService,
    CreateDataRequestUseCase,
    UpdateDataRequestUseCase,
    SetLegalHoldUseCase,
    RunRetentionUseCase,
  ],
  exports: [
    DATA_REQUEST_REPOSITORY,
    RETENTION_POLICY,
    RetentionPurgeService,
    AccessReviewService,
    RunRetentionUseCase,
  ],
})
export class ComplianceModule {}
