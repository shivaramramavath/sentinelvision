import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { Redis } from 'ioredis';
import sharp from 'sharp';
import { BaseUseCase } from '../../../../libs/core/application/use-cases/base.use-case.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { CANDIDATE_REPOSITORY } from '../../../candidates/candidates.tokens.js';
import { EvidenceStatus } from '../../../candidates/domain/enums/candidate.enums.js';
import type { ICandidateRepository } from '../../../candidates/domain/interfaces/candidate-repository.interface.js';
import { CandidatesObjectCacheService } from '../../../candidates/infrastructure/cache/candidates-object-cache.service.js';
import type { EvidenceEntity } from '../../domain/entities/evidence.entity.js';
import { EvidenceKind } from '../../domain/enums/evidence.enums.js';
import type { IEvidenceRepository } from '../../domain/interfaces/evidence-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../evidence.tokens.js';
import { EvidenceListCacheService } from '../../infrastructure/cache/evidence-list-cache.service.js';
import { EvidenceObjectCacheService } from '../../infrastructure/cache/evidence-object-cache.service.js';
import type { EvidenceStoreJob } from '../../infrastructure/messaging/contracts/evidence-store.job.js';

@Injectable()
export class StoreEvidenceUseCase extends BaseUseCase<
  EvidenceStoreJob,
  EvidenceEntity[]
> {
  private readonly logger = new Logger(StoreEvidenceUseCase.name);

  constructor(
    @Inject(EVIDENCE_REPOSITORY)
    private readonly evidenceRepo: IEvidenceRepository,
    @Inject(CANDIDATE_REPOSITORY)
    private readonly candidateRepo: ICandidateRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
    private readonly objectCache: EvidenceObjectCacheService,
    private readonly listCache: EvidenceListCacheService,
    @Optional()
    private readonly candidateCache?: CandidatesObjectCacheService,
  ) {
    super();
  }

  protected async run(job: EvidenceStoreJob): Promise<EvidenceEntity[]> {
    const keys =
      job.cropKeys.length > 0
        ? job.cropKeys
        : [
            `cand:${job.eventId}:face`,
            `cand:${job.eventId}:body`,
            `cand:${job.eventId}:context`,
          ];

    const created: EvidenceEntity[] = [];
    for (const key of keys) {
      const raw = await this.redis.getBuffer(key);
      if (!raw || raw.length === 0) {
        continue;
      }

      const kind = this.inferKind(key);
      const sanitized = await sharp(raw).rotate().png().toBuffer();
      const sha256 = createHash('sha256').update(sanitized).digest('hex');

      const uploaded = await this.storage.upload(sanitized, {
        folder: `evidence/${job.caseId}/${job.candidateId}`,
        resourceType: 'image',
      });

      const saved = await this.evidenceRepo.create({
        candidateId: job.candidateId,
        caseId: job.caseId,
        kind,
        publicId: uploaded.publicId,
        sha256,
        ledgerSeq: null,
      });

      await this.auditWriter.record({
        type: AuditEventType.EvidenceAccessed,
        subjectType: 'evidence',
        subjectId: saved.id,
        payload: {
          action: 'stored',
          candidateId: job.candidateId,
          caseId: job.caseId,
          kind,
          sha256,
          publicId: uploaded.publicId,
        },
      });

      await this.objectCache.set(saved.id, saved);
      created.push(saved);
    }

    if (created.length === 0) {
      this.logger.warn(
        `Expired or missing Redis crops for candidate=${job.candidateId}; marking evidence failed`,
      );
      await this.candidateRepo.updateEvidenceStatus(
        job.candidateId,
        EvidenceStatus.Failed,
      );
      await this.candidateCache?.del(job.candidateId);
      return [];
    }

    await this.candidateRepo.updateEvidenceStatus(
      job.candidateId,
      EvidenceStatus.Stored,
    );
    await Promise.all([
      this.candidateCache?.del(job.candidateId),
      this.listCache.invalidateNamespace(),
    ]);
    return created;
  }

  private inferKind(key: string): EvidenceKind {
    if (key.includes(':face')) return EvidenceKind.Face;
    if (key.includes(':body')) return EvidenceKind.Body;
    return EvidenceKind.Context;
  }
}
