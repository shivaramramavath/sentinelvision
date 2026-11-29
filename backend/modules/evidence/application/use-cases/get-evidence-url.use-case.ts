import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { IEvidenceRepository } from '../../domain/interfaces/evidence-repository.interface.js';
import { EVIDENCE_REPOSITORY } from '../../evidence.tokens.js';
import { EvidenceObjectCacheService } from '../../infrastructure/cache/evidence-object-cache.service.js';

export interface GetEvidenceUrlInput {
  evidenceId: string;
  actorId: string;
}

export interface EvidenceSignedUrlDto {
  id: string;
  url: string;
  sha256: string;
  expiresInSec: number;
}

const SIGNED_URL_TTL_SEC = 300;

@Injectable()
export class GetEvidenceUrlUseCase extends BaseUseCase<
  GetEvidenceUrlInput,
  EvidenceSignedUrlDto
> {
  protected readonly useCaseName = 'GetEvidenceUrlUseCase';

  constructor(
    @Inject(EVIDENCE_REPOSITORY)
    private readonly repo: IEvidenceRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
    private readonly objectCache: EvidenceObjectCacheService,
  ) {
    super();
  }

  protected async run(
    input: GetEvidenceUrlInput,
  ): Promise<EvidenceSignedUrlDto> {
    let ev = await this.objectCache.get(input.evidenceId);
    if (!ev) {
      ev = await this.repo.findById(input.evidenceId);
      if (ev) {
        await this.objectCache.set(ev.id, ev);
      }
    }
    if (!ev) {
      throw new NotFoundException(`Evidence '${input.evidenceId}' not found`);
    }

    const url = this.storage.signedUrl(ev.publicId, SIGNED_URL_TTL_SEC);

    await this.auditWriter.record({
      type: AuditEventType.EvidenceAccessed,
      actorId: input.actorId,
      subjectType: 'evidence',
      subjectId: ev.id,
      payload: {
        action: 'signed_url',
        candidateId: ev.candidateId,
        caseId: ev.caseId,
        sha256: ev.sha256,
        ttlSec: SIGNED_URL_TTL_SEC,
      },
    });

    return {
      id: ev.id,
      url,
      sha256: ev.sha256,
      expiresInSec: SIGNED_URL_TTL_SEC,
    };
  }
}
