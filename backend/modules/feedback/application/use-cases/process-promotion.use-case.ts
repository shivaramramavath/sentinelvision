import { Inject, Injectable, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../libs/infrastructure/ml/ml-client.interface.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { CANDIDATE_REPOSITORY } from '../../../candidates/candidates.tokens.js';
import { CandidateStatus } from '../../../candidates/domain/enums/candidate.enums.js';
import type { ICandidateRepository } from '../../../candidates/domain/interfaces/candidate-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../../evidence/evidence.tokens.js';
import type { IEvidenceRepository } from '../../../evidence/domain/interfaces/evidence-repository.interface.js';
import {
  EnrollmentStatus,
  ReferenceSource,
} from '../../../references/domain/enums/reference.enums.js';
import type { IReferenceImageRepository } from '../../../references/domain/interfaces/reference-image-repository.interface.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../../references/references.tokens.js';
import {
  CANDIDATE_CONFIRMED_EVENT,
  SIGHTING_CONFIRMED_EVENT,
} from '../../../reviews/domain/events/review.events.js';
import {
  SightingImageKind,
  SightingStatus,
} from '../../../sightings/domain/enums/sighting.enums.js';
import type { ISightingImageRepository } from '../../../sightings/domain/interfaces/sighting-image-repository.interface.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import {
  SIGHTING_IMAGE_REPOSITORY,
  SIGHTING_REPOSITORY,
} from '../../../sightings/sightings.tokens.js';
import type { ICalibrationLabelRepository } from '../../domain/interfaces/calibration-label-repository.interface.js';
import { CALIBRATION_LABEL_REPOSITORY } from '../../feedback.tokens.js';
import type { FeedbackJob } from '../../infrastructure/messaging/contracts/feedback.job.js';

@Injectable()
export class ProcessPromotionUseCase extends BaseUseCase<
  FeedbackJob,
  { promoted: boolean }
> {
  protected readonly useCaseName = 'ProcessPromotionUseCase';

  constructor(
    @Inject(CALIBRATION_LABEL_REPOSITORY)
    private readonly labelRepo: ICalibrationLabelRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly events: EventEmitter2,
    @Optional() @Inject(ML_CLIENT) private readonly mlClient?: IMlClient,
    @Optional() @Inject(MEDIA_STORAGE) private readonly storage?: IMediaStorage,
    @Optional()
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo?: ISightingRepository,
    @Optional()
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly sightingImageRepo?: ISightingImageRepository,
    @Optional()
    @Inject(CANDIDATE_REPOSITORY)
    private readonly candidateRepo?: ICandidateRepository,
    @Optional()
    @Inject(EVIDENCE_REPOSITORY)
    private readonly evidenceRepo?: IEvidenceRepository,
    @Optional()
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly refRepo?: IReferenceImageRepository,
  ) {
    super();
  }

  protected async run(job: FeedbackJob): Promise<{ promoted: boolean }> {
    // Guardrail: auto-verified (ml_verified) sightings NEVER promote references.
    const sighting =
      job.sightingId && this.sightingRepo
        ? await this.sightingRepo.findById(job.sightingId).catch(() => null)
        : null;
    if (sighting && sighting.status !== SightingStatus.Confirmed) {
      this.logger.warn(
        `Skipping promotion for sighting ${sighting.id}: status=${sighting.status} (human confirmation required)`,
      );
      return { promoted: false };
    }

    const candidate =
      job.candidateId && this.candidateRepo
        ? await this.candidateRepo.findById(job.candidateId).catch(() => null)
        : null;
    if (
      !sighting &&
      candidate &&
      candidate.status !== CandidateStatus.Confirmed
    ) {
      return { promoted: false };
    }

    let publicId: string | undefined;
    let sha256 = 'promoted';

    if (job.sightingId && this.sightingImageRepo) {
      const imgs = await this.sightingImageRepo
        .findBySightingId(job.sightingId)
        .catch(() => []);
      const best =
        imgs.find((i) => i.kind === SightingImageKind.Face) ??
        imgs.find((i) => i.kind === SightingImageKind.Body) ??
        imgs[0];
      publicId = best?.publicId;
      if (best?.sha256) sha256 = best.sha256;
    } else if (job.candidateId && this.evidenceRepo) {
      const evs = await this.evidenceRepo
        .findByCandidateId(job.candidateId)
        .catch(() => []);
      publicId = evs[0]?.publicId;
      if (evs[0]?.sha256) sha256 = evs[0].sha256;
    }

    if (publicId && this.refRepo && this.mlClient && this.storage) {
      const ref = await this.refRepo.create({
        caseId: job.caseId,
        publicId,
        sha256,
        bytes: 0,
        width: 0,
        height: 0,
        vectorIds: [],
        uploadedBy: 'system',
        source: ReferenceSource.Promoted,
        enrollmentStatus: EnrollmentStatus.Pending,
        modalities: [],
      });
      const imageUrl = this.storage.signedUrl(publicId, 300);
      const enrollRes = await this.mlClient.enroll({
        caseId: job.caseId,
        referenceId: ref.id,
        imageUrl,
        source: 'promoted',
      });
      await this.refRepo.update(ref.id, {
        enrollmentStatus:
          enrollRes.status === 'enrolled'
            ? EnrollmentStatus.Enrolled
            : EnrollmentStatus.Rejected,
        modalities: enrollRes.modalities,
        modelVersion: enrollRes.modelVersion,
        vectorIds: enrollRes.vectorIds,
      });
    }

    await this.labelRepo.create({
      caseId: job.caseId,
      candidateId: job.candidateId,
      sightingId: job.sightingId,
      features: candidate?.scores ?? {},
      label: 1,
      source: job.source ?? 'human_confirmed',
    });

    await this.redis
      .set(
        `lastsighting:${job.caseId}`,
        JSON.stringify({
          caseId: job.caseId,
          sightingId: job.sightingId,
          candidateId: job.candidateId,
          ts: Date.now(),
        }),
        'EX',
        604_800,
      )
      .catch(() => undefined);

    if (job.candidateId) {
      this.events.emit(CANDIDATE_CONFIRMED_EVENT, {
        candidateId: job.candidateId,
        caseId: job.caseId,
      });
    }
    if (job.sightingId) {
      this.events.emit(SIGHTING_CONFIRMED_EVENT, {
        sightingId: job.sightingId,
        caseId: job.caseId,
      });
    }

    return { promoted: true };
  }
}
