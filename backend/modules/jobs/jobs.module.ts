import { Module } from '@nestjs/common';
import { JobRegistryService } from './application/services/job-registry.service.js';
import { ListJobsUseCase } from './application/use-cases/list-jobs.use-case.js';
import { RunJobUseCase } from './application/use-cases/run-job.use-case.js';
import { AuditVerifyJob } from './impl/audit-verify.job.js';
import { DbFlushJob } from './impl/db-flush.job.js';
import { DeviceExpiryJob } from './impl/device-expiry.job.js';
import { RecalibrationExportJob } from './impl/recalibration-export.job.js';
import { ReconcileJob } from './impl/reconcile.job.js';
import { RemindersEscalationJob } from './impl/reminders-escalation.job.js';
import { StatsIntegrityJob } from './impl/stats-integrity.job.js';
import { JobsCacheModule } from './infrastructure/cache/jobs-cache.module.js';
import { SCHEDULED_JOBS } from './jobs.tokens.js';
import { JobsController } from './presentation/controllers/jobs.controller.js';

@Module({
  imports: [JobsCacheModule],
  controllers: [JobsController],
  providers: [
    DbFlushJob,
    AuditVerifyJob,
    DeviceExpiryJob,
    RemindersEscalationJob,
    ReconcileJob,
    StatsIntegrityJob,
    RecalibrationExportJob,
    {
      provide: SCHEDULED_JOBS,
      inject: [
        DbFlushJob,
        AuditVerifyJob,
        DeviceExpiryJob,
        RemindersEscalationJob,
        ReconcileJob,
        StatsIntegrityJob,
        RecalibrationExportJob,
      ],
      useFactory: (
        dbFlush: DbFlushJob,
        auditVerify: AuditVerifyJob,
        deviceExpiry: DeviceExpiryJob,
        reminders: RemindersEscalationJob,
        reconcile: ReconcileJob,
        statsIntegrity: StatsIntegrityJob,
        recalibration: RecalibrationExportJob,
      ) => [
        dbFlush,
        auditVerify,
        deviceExpiry,
        reminders,
        reconcile,
        statsIntegrity,
        recalibration,
      ],
    },
    JobRegistryService,
    ListJobsUseCase,
    RunJobUseCase,
  ],
  exports: [JobRegistryService, ListJobsUseCase, RunJobUseCase],
})
export class JobsModule {}
