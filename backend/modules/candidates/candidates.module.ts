import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CamerasModule } from '../cameras/cameras.module.js';
import { CasesModule } from '../cases/cases.module.js';
import { EvidenceModule } from '../evidence/evidence.module.js';
import { CandidateMapper } from './application/mappers/candidate.mapper.js';
import { GetCandidateUseCase } from './application/use-cases/get-candidate.use-case.js';
import { IngestCandidateUseCase } from './application/use-cases/ingest-candidate.use-case.js';
import { ListCandidatesUseCase } from './application/use-cases/list-candidates.use-case.js';
import {
  CANDIDATE_INGESTOR,
  CANDIDATE_REPOSITORY,
} from './candidates.tokens.js';
import { CandidatesCacheModule } from './infrastructure/cache/candidates-cache.module.js';
import { CandidatesPublisher } from './infrastructure/messaging/publishers/candidates.publisher.js';
import { CandidateRepository } from './infrastructure/repositories/candidate.repository.js';
import {
  Candidate,
  CandidateSchema,
} from './infrastructure/schemas/candidate.schema.js';
import { CandidatesController } from './presentation/controllers/candidates.controller.js';

@Module({
  imports: [
    CandidatesCacheModule,
    CamerasModule,
    CasesModule,
    forwardRef(() => EvidenceModule),
    MongooseModule.forFeature([
      { name: Candidate.name, schema: CandidateSchema },
    ]),
  ],
  controllers: [CandidatesController],
  providers: [
    CandidateMapper,
    CandidatesPublisher,
    { provide: CANDIDATE_REPOSITORY, useClass: CandidateRepository },
    IngestCandidateUseCase,
    { provide: CANDIDATE_INGESTOR, useExisting: IngestCandidateUseCase },
    ListCandidatesUseCase,
    GetCandidateUseCase,
  ],
  exports: [
    CANDIDATE_REPOSITORY,
    CANDIDATE_INGESTOR,
    CandidateMapper,
    IngestCandidateUseCase,
    CandidatesCacheModule,
  ],
})
export class CandidatesModule {}
