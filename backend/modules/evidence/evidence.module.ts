import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { CandidatesModule } from '../candidates/candidates.module.js';
import { EvidenceMapper } from './application/mappers/evidence.mapper.js';
import { EvidenceVerifyService } from './application/services/evidence-verify.service.js';
import { GetEvidenceUrlUseCase } from './application/use-cases/get-evidence-url.use-case.js';
import { StoreEvidenceUseCase } from './application/use-cases/store-evidence.use-case.js';
import { EVIDENCE_REPOSITORY } from './evidence.tokens.js';
import { EvidenceCacheModule } from './infrastructure/cache/evidence-cache.module.js';
import { EvidenceRepository } from './infrastructure/repositories/evidence.repository.js';
import {
  Evidence,
  EvidenceSchema,
} from './infrastructure/schemas/evidence.schema.js';
import { EvidenceController } from './presentation/controllers/evidence.controller.js';

@Module({
  imports: [
    StorageModule,
    EvidenceCacheModule,
    forwardRef(() => CandidatesModule),
    MongooseModule.forFeature([
      { name: Evidence.name, schema: EvidenceSchema },
    ]),
  ],
  controllers: [EvidenceController],
  providers: [
    EvidenceMapper,
    { provide: EVIDENCE_REPOSITORY, useClass: EvidenceRepository },
    StoreEvidenceUseCase,
    GetEvidenceUrlUseCase,
    EvidenceVerifyService,
  ],
  exports: [
    EVIDENCE_REPOSITORY,
    EvidenceMapper,
    StoreEvidenceUseCase,
    GetEvidenceUrlUseCase,
    EvidenceVerifyService,
  ],
})
export class EvidenceModule {}
