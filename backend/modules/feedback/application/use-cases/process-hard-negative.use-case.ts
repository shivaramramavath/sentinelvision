import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IVectorStore,
  VECTOR_STORE,
} from '../../../../libs/infrastructure/external/vector/vector-store.interface.js';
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
import type { ICandidateRepository } from '../../../candidates/domain/interfaces/candidate-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../../evidence/evidence.tokens.js';
import type { IEvidenceRepository } from '../../../evidence/domain/interfaces/evidence-repository.interface.js';
import { SightingImageKind } from '../../../sightings/domain/enums/sighting.enums.js';
import type { ISightingImageRepository } from '../../../sightings/domain/interfaces/sighting-image-repository.interface.js';
import { SIGHTING_IMAGE_REPOSITORY } from '../../../sightings/sightings.tokens.js';
import type { ICalibrationLabelRepository } from '../../domain/interfaces/calibration-label-repository.interface.js';
import { CALIBRATION_LABEL_REPOSITORY } from '../../feedback.tokens.js';
import type { FeedbackJob } from '../../infrastructure/messaging/contracts/feedback.job.js';

@Injectable()
export class ProcessHardNegativeUseCase extends BaseUseCase<FeedbackJob, void> {
  protected readonly useCaseName = 'ProcessHardNegativeUseCase';

  constructor(
    @Inject(CALIBRATION_LABEL_REPOSITORY)
    private readonly labelRepo: ICalibrationLabelRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Optional() @Inject(ML_CLIENT) private readonly mlClient?: IMlClient,
    @Optional()
    @Inject(VECTOR_STORE)
    private readonly vectorStore?: IVectorStore,
    @Optional()
    @Inject(CANDIDATE_REPOSITORY)
    private readonly candidateRepo?: ICandidateRepository,
    @Optional()
    @Inject(EVIDENCE_REPOSITORY)
    private readonly evidenceRepo?: IEvidenceRepository,
    @Optional()
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly sightingImageRepo?: ISightingImageRepository,
    @Optional() @Inject(MEDIA_STORAGE) private readonly storage?: IMediaStorage,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  protected async run(job: FeedbackJob): Promise<void> {
    const candidate =
      job.candidateId && this.candidateRepo
        ? await this.candidateRepo.findById(job.candidateId).catch(() => null)
        : null;

    const cropBuffer = await this.loadCropBuffer(job);
    if (cropBuffer && this.mlClient && this.vectorStore) {
      const vector = await this.mlClient.embedReid(cropBuffer);
      const id =
        job.sightingId ?? job.candidateId ?? `${job.caseId}-${Date.now()}`;
      const reidIndex = this.config?.PINECONE_INDEX_REID ?? 'sentinel-reid';
      await this.vectorStore.upsert(reidIndex, 'hardneg', [
        {
          id: `hardneg:${id}`,
          values: vector,
          metadata: {
            caseId: job.caseId,
            candidateId: job.candidateId ?? '',
            sightingId: job.sightingId ?? '',
          },
        },
      ]);
    }

    await this.labelRepo.create({
      caseId: job.caseId,
      candidateId: job.candidateId,
      sightingId: job.sightingId,
      features: candidate?.scores ?? {},
      label: 0,
      source: job.source ?? 'human_rejected',
    });

    await this.redis
      .publish('hardneg:invalidate', JSON.stringify({ caseId: job.caseId }))
      .catch(() => 0);
  }

  private async loadCropBuffer(job: FeedbackJob): Promise<Buffer | null> {
    if (!this.storage) return null;
    let publicId: string | undefined;

    if (job.sightingId && this.sightingImageRepo) {
      const imgs = await this.sightingImageRepo
        .findBySightingId(job.sightingId)
        .catch(() => []);
      const body =
        imgs.find((i) => i.kind === SightingImageKind.Body) ?? imgs[0];
      publicId = body?.publicId;
    } else if (job.candidateId && this.evidenceRepo) {
      const evs = await this.evidenceRepo
        .findByCandidateId(job.candidateId)
        .catch(() => []);
      publicId = evs[0]?.publicId;
    }

    if (!publicId) return null;
    try {
      const url = this.storage.signedUrl(publicId, 120);
      const res = await fetch(url);
      return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    } catch {
      return null;
    }
  }
}
