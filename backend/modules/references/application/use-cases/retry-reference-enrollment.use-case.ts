import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { EnrollmentStatus } from '../../domain/enums/reference.enums.js';
import type { IReferenceImageRepository } from '../../domain/interfaces/reference-image-repository.interface.js';
import type { EnrollReferenceJob } from '../../infrastructure/messaging/contracts/enroll-reference.job.js';
import { ReferencesListCacheService } from '../../infrastructure/cache/references-list-cache.service.js';
import { ReferencesObjectCacheService } from '../../infrastructure/cache/references-object-cache.service.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../references.tokens.js';

export interface RetryEnrollmentCommand {
  caseId: string;
  refId: string;
  actorId: string;
}

@Injectable()
export class RetryReferenceEnrollmentUseCase extends BaseUseCase<
  RetryEnrollmentCommand,
  { queued: boolean }
> {
  protected readonly useCaseName = RetryReferenceEnrollmentUseCase.name;

  constructor(
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly repo: IReferenceImageRepository,
    @Inject(getQueueToken(QUEUE_NAMES.enroll))
    private readonly enrollQueue: Queue<EnrollReferenceJob>,
    private readonly objectCache: ReferencesObjectCacheService,
    private readonly listCache: ReferencesListCacheService,
  ) {
    super();
  }

  protected async run(
    command: RetryEnrollmentCommand,
  ): Promise<{ queued: boolean }> {
    const ref = await this.repo.findById(command.refId);
    if (!ref || ref.deletedAt || ref.caseId !== command.caseId) {
      throw new AppException(
        'REFERENCE_NOT_FOUND',
        'Reference image not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    await this.repo.update(ref.id, {
      enrollmentStatus: EnrollmentStatus.Pending,
      rejectReason: undefined,
    });
    await Promise.all([
      this.objectCache.invalidate(ref.id),
      this.listCache.invalidateAll(),
    ]);

    await this.enrollQueue.add(
      'enroll',
      {
        caseId: command.caseId,
        referenceId: ref.id,
        actorId: command.actorId,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );

    return { queued: true };
  }
}
