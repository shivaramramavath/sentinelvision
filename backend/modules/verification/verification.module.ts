import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CamerasModule } from '../cameras/cameras.module.js';
import { CasesModule } from '../cases/cases.module.js';
import { ConsentModule } from '../consent/consent.module.js';
import { ModelsModule } from '../models/models.module.js';
import { SightingsModule } from '../sightings/sightings.module.js';
import { VerificationSettingsMapper } from './application/mappers/verification-settings.mapper.js';
import { DefaultVerificationPolicy } from './application/policy/verification.policy.js';
import { AutoPauseService } from './application/services/auto-pause.service.js';
import { ReadinessGate } from './application/services/readiness.gate.js';
import { SpotCheckService } from './application/services/spot-check.service.js';
import { DecideVerificationUseCase } from './application/use-cases/decide-verification.use-case.js';
import { GetVerificationStatusUseCase } from './application/use-cases/get-verification-status.use-case.js';
import { ReevaluateTrailUseCase } from './application/use-cases/reevaluate-trail.use-case.js';
import { SampleSpotChecksUseCase } from './application/use-cases/sample-spot-checks.use-case.js';
import { UpdateVerificationSettingsUseCase } from './application/use-cases/update-verification-settings.use-case.js';
import { VerificationCacheModule } from './infrastructure/cache/verification-cache.module.js';
import { VerificationPublisher } from './infrastructure/messaging/publishers/verification.publisher.js';
import { VerificationSettingsRepository } from './infrastructure/repositories/verification-settings.repository.js';
import {
  VerificationSettings,
  VerificationSettingsSchema,
} from './infrastructure/schemas/verification-settings.schema.js';
import { VerificationController } from './presentation/controllers/verification.controller.js';
import {
  AUTO_PAUSE_SERVICE,
  READINESS_GATE,
  VERIFICATION_POLICY,
  VERIFICATION_SETTINGS_REPOSITORY,
} from './verification.tokens.js';

@Module({
  imports: [
    VerificationCacheModule,
    CamerasModule,
    CasesModule,
    ConsentModule,
    ModelsModule,
    SightingsModule,
    MongooseModule.forFeature([
      { name: VerificationSettings.name, schema: VerificationSettingsSchema },
    ]),
  ],
  controllers: [VerificationController],
  providers: [
    VerificationSettingsMapper,
    VerificationPublisher,
    SpotCheckService,
    {
      provide: VERIFICATION_SETTINGS_REPOSITORY,
      useClass: VerificationSettingsRepository,
    },
    { provide: VERIFICATION_POLICY, useClass: DefaultVerificationPolicy },
    { provide: AUTO_PAUSE_SERVICE, useClass: AutoPauseService },
    { provide: READINESS_GATE, useClass: ReadinessGate },
    DecideVerificationUseCase,
    ReevaluateTrailUseCase,
    SampleSpotChecksUseCase,
    UpdateVerificationSettingsUseCase,
    GetVerificationStatusUseCase,
  ],
  exports: [
    VERIFICATION_SETTINGS_REPOSITORY,
    VERIFICATION_POLICY,
    AUTO_PAUSE_SERVICE,
    READINESS_GATE,
    SpotCheckService,
    DecideVerificationUseCase,
    ReevaluateTrailUseCase,
  ],
})
export class VerificationModule {}
