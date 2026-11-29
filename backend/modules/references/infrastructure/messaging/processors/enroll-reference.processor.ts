import {
  Inject,
  Injectable,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConnectionOptions, Job } from 'bullmq';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../../libs/infrastructure/ml/ml-client.interface.js';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import { QUEUE_NAMES } from '../../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { createRedisOptions } from '../../../../../libs/infrastructure/redis/redis.config.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../../libs/infrastructure/storage/media-storage.interface.js';
import {
  type IRealtimePublisher,
  REALTIME_EVENTS,
  REALTIME_PUBLISHER,
} from '../../../../../libs/infrastructure/websocket/index.js';
import { AUDIT_WRITER } from '../../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { EnrollmentStatus } from '../../../domain/enums/reference.enums.js';
import type { IReferenceImageRepository } from '../../../domain/interfaces/reference-image-repository.interface.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../../references.tokens.js';
import { ReferencesListCacheService } from '../../cache/references-list-cache.service.js';
import { ReferencesObjectCacheService } from '../../cache/references-object-cache.service.js';
import type { EnrollReferenceJob } from '../contracts/enroll-reference.job.js';

@Injectable()
export class EnrollReferenceProcessor
  extends BaseProcessor<EnrollReferenceJob>
  implements OnModuleInit
{
  constructor(
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly repo: IReferenceImageRepository,
    @Inject(MEDIA_STORAGE)
    private readonly storage: IMediaStorage,
    @Inject(ML_CLIENT)
    private readonly mlClient: IMlClient,
    private readonly objectCache: ReferencesObjectCacheService,
    private readonly listCache: ReferencesListCacheService,
    @Inject(REALTIME_PUBLISHER)
    private readonly realtime: IRealtimePublisher,
    @Inject(AUDIT_WRITER)
    private readonly auditWriter: IAuditWriter,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config) return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.enroll, connection, { concurrency: 2 });
  }

  protected async handle(job: Job<EnrollReferenceJob>): Promise<void> {
    const { caseId, referenceId, actorId } = job.data;
    const ref = await this.repo.findById(referenceId);
    if (!ref || ref.deletedAt) return;

    const imageUrl = this.storage.signedUrl(ref.publicId, 300);

    try {
      const res = await this.mlClient.enroll({
        caseId,
        referenceId,
        imageUrl,
        source: ref.source,
      });

      const status =
        res.status === 'enrolled'
          ? EnrollmentStatus.Enrolled
          : EnrollmentStatus.Rejected;

      await this.repo.update(ref.id, {
        enrollmentStatus: status,
        modalities: res.modalities,
        poseBin: res.poseBin ?? undefined,
        quality: res.quality ?? undefined,
        modelVersion: res.modelVersion,
        vectorIds: res.vectorIds,
        rejectReason: res.rejectReason ?? undefined,
      });

      await Promise.all([
        this.objectCache.invalidate(ref.id),
        this.listCache.invalidateAll(),
        this.auditWriter.record({
          type:
            status === EnrollmentStatus.Enrolled
              ? AuditEventType.ReferenceEnrolled
              : AuditEventType.ReferenceRejected,
          actorId,
          subjectType: 'reference_image',
          subjectId: ref.id,
          payload: {
            caseId,
            modalities: res.modalities,
            poseBin: res.poseBin,
            rejectReason: res.rejectReason,
          },
          ts: new Date(),
        }),
      ]);

      await this.emitReferenceUpdated(caseId, ref.id, status);
    } catch (err) {
      const maxAttempts = job.opts.attempts ?? 1;
      if (job.attemptsMade + 1 >= maxAttempts) {
        const message =
          err instanceof Error ? err.message : 'Enrollment failed';
        await this.repo.update(ref.id, {
          enrollmentStatus: EnrollmentStatus.Failed,
          rejectReason: message,
        });
        await Promise.all([
          this.objectCache.invalidate(ref.id),
          this.listCache.invalidateAll(),
          this.auditWriter.record({
            type: AuditEventType.ReferenceFailed,
            actorId,
            subjectType: 'reference_image',
            subjectId: ref.id,
            payload: { caseId, error: message },
            ts: new Date(),
          }),
        ]);
        await this.emitReferenceUpdated(
          caseId,
          ref.id,
          EnrollmentStatus.Failed,
        );
      }
      throw err;
    }
  }

  private async emitReferenceUpdated(
    caseId: string,
    referenceId: string,
    status: EnrollmentStatus,
  ): Promise<void> {
    const payload = {
      caseId,
      referenceId,
      enrollmentStatus: status,
      at: new Date().toISOString(),
    };
    await Promise.all([
      this.realtime.emitToRoom(
        `case:${caseId}`,
        REALTIME_EVENTS.ReferenceUpdated,
        payload,
      ),
      this.realtime.emitToAll(REALTIME_EVENTS.ReferenceUpdated, payload),
    ]);
  }
}
