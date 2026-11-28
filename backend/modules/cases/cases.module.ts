import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CasesCacheListener } from './application/listeners/cases-cache.listener.js';
import { CaseMapper } from './application/mappers/case.mapper.js';
import { CaseNumberService } from './application/services/case-number.service.js';
import { CasesService } from './application/services/cases.service.js';
import { ActivateCaseUseCase } from './application/use-cases/activate-case.use-case.js';
import { ChangeCaseStatusUseCase } from './application/use-cases/change-case-status.use-case.js';
import { CloseCaseUseCase } from './application/use-cases/close-case.use-case.js';
import { CreateCaseUseCase } from './application/use-cases/create-case.use-case.js';
import { DeleteCaseUseCase } from './application/use-cases/delete-case.use-case.js';
import { GetCaseUseCase } from './application/use-cases/get-case.use-case.js';
import { ListCasesUseCase } from './application/use-cases/list-cases.use-case.js';
import { ReopenCaseUseCase } from './application/use-cases/reopen-case.use-case.js';
import { UpdateCaseUseCase } from './application/use-cases/update-case.use-case.js';
import {
  CASE_REPOSITORY,
  CASE_TRANSITION_POLICY,
  REFERENCE_READINESS_CHECKER,
} from './cases.tokens.js';
import { CaseStateMachine } from './domain/aggregates/case.aggregate.js';
import { DefaultCaseTransitionPolicy } from './domain/interfaces/case-transition-policy.interface.js';
import { CasesListCacheService } from './infrastructure/cache/cases-list-cache.service.js';
import { CasesObjectCacheService } from './infrastructure/cache/cases-object-cache.service.js';
import {
  CaseRepository,
  MongoReferenceReadinessChecker,
} from './infrastructure/repositories/case.repository.js';
import { CasesSocketListener } from './infrastructure/websocket/cases-socket.listener.js';
import { Case, CaseSchema } from './infrastructure/schemas/case.schema.js';
import {
  Counter,
  CounterSchema,
} from './infrastructure/schemas/counter.schema.js';
import { CasesController } from './presentation/controllers/cases.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Case.name, schema: CaseSchema },
      { name: Counter.name, schema: CounterSchema },
    ]),
  ],
  controllers: [CasesController],
  providers: [
    CaseMapper,
    CaseNumberService,
    CasesObjectCacheService,
    CasesListCacheService,
    { provide: CASE_TRANSITION_POLICY, useClass: DefaultCaseTransitionPolicy },
    { provide: CASE_REPOSITORY, useClass: CaseRepository },
    {
      provide: REFERENCE_READINESS_CHECKER,
      useClass: MongoReferenceReadinessChecker,
    },
    CaseStateMachine,
    CasesService,
    CasesCacheListener,
    CasesSocketListener,
    CreateCaseUseCase,
    UpdateCaseUseCase,
    GetCaseUseCase,
    ListCasesUseCase,
    ActivateCaseUseCase,
    ChangeCaseStatusUseCase,
    CloseCaseUseCase,
    ReopenCaseUseCase,
    DeleteCaseUseCase,
  ],
  exports: [
    CASE_REPOSITORY,
    CASE_TRANSITION_POLICY,
    REFERENCE_READINESS_CHECKER,
    CaseStateMachine,
    CaseMapper,
    CasesService,
  ],
})
export class CasesModule {}
