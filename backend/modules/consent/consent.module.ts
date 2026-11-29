import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CamerasModule } from '../cameras/cameras.module.js';
import { ConsentCacheListener } from './application/listeners/consent-cache.listener.js';
import { ConsentEnforcementListener } from './application/listeners/consent-enforcement.listener.js';
import { ConsentRecordMapper } from './application/mappers/consent-record.mapper.js';
import { ConsentService } from './application/services/consent.service.js';
import { CreateConsentUseCase } from './application/use-cases/create-consent.use-case.js';
import { GetConsentUseCase } from './application/use-cases/get-consent.use-case.js';
import { ListActiveCamerasUseCase } from './application/use-cases/list-active-cameras.use-case.js';
import { RenewConsentUseCase } from './application/use-cases/renew-consent.use-case.js';
import { RevokeConsentUseCase } from './application/use-cases/revoke-consent.use-case.js';
import { CONSENT_POLICY, CONSENT_RECORD_REPOSITORY } from './consent.tokens.js';
import { DefaultConsentPolicy } from './domain/policies/default-consent.policy.js';
import { ConsentListCacheService } from './infrastructure/cache/consent-list-cache.service.js';
import { ConsentObjectCacheService } from './infrastructure/cache/consent-object-cache.service.js';
import { ConsentRecordRepository } from './infrastructure/repositories/consent-record.repository.js';
import {
  ConsentRecord,
  ConsentRecordSchema,
} from './infrastructure/schemas/consent-record.schema.js';
import { ConsentController } from './presentation/controllers/consent.controller.js';
import { InternalCamerasController } from './presentation/controllers/internal-cameras.controller.js';

@Module({
  imports: [
    CamerasModule,
    MongooseModule.forFeature([
      { name: ConsentRecord.name, schema: ConsentRecordSchema },
    ]),
  ],
  controllers: [ConsentController, InternalCamerasController],
  providers: [
    ConsentRecordMapper,
    ConsentObjectCacheService,
    ConsentListCacheService,
    { provide: CONSENT_POLICY, useClass: DefaultConsentPolicy },
    { provide: CONSENT_RECORD_REPOSITORY, useClass: ConsentRecordRepository },
    ConsentService,
    ConsentCacheListener,
    ConsentEnforcementListener,
    CreateConsentUseCase,
    RenewConsentUseCase,
    RevokeConsentUseCase,
    GetConsentUseCase,
    ListActiveCamerasUseCase,
  ],
  exports: [
    CONSENT_POLICY,
    CONSENT_RECORD_REPOSITORY,
    ConsentService,
    ConsentRecordMapper,
  ],
})
export class ConsentModule {}
