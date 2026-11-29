import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { ISightingImageRepository } from '../../domain/interfaces/sighting-image-repository.interface.js';
import { SIGHTING_IMAGE_REPOSITORY } from '../../sightings.tokens.js';

export interface GetSightingImageUrlInput {
  sightingId: string;
  imageId: string;
  actorId: string;
}

export interface SightingImageSignedUrlDto {
  id: string;
  sightingId: string;
  url: string;
  sha256: string;
  expiresInSec: number;
}

const SIGNED_URL_TTL_SEC = 300;

@Injectable()
export class GetSightingImageUrlUseCase extends BaseUseCase<
  GetSightingImageUrlInput,
  SightingImageSignedUrlDto
> {
  protected readonly useCaseName = 'GetSightingImageUrlUseCase';

  constructor(
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly imageRepo: ISightingImageRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
  ) {
    super();
  }

  protected async run(
    input: GetSightingImageUrlInput,
  ): Promise<SightingImageSignedUrlDto> {
    const img = await this.imageRepo.findById(input.imageId);
    if (!img || img.sightingId !== input.sightingId) {
      throw new NotFoundException(
        `Sighting image '${input.imageId}' not found for sighting '${input.sightingId}'`,
      );
    }

    const url = this.storage.signedUrl(img.publicId, SIGNED_URL_TTL_SEC);
    await this.auditWriter.record({
      type: AuditEventType.EvidenceAccessed,
      actorId: input.actorId,
      subjectType: 'sighting_image',
      subjectId: img.id,
      payload: {
        action: 'signed_url',
        sightingId: img.sightingId,
        caseId: img.caseId,
        sha256: img.sha256,
        ttlSec: SIGNED_URL_TTL_SEC,
      },
    });

    return {
      id: img.id,
      sightingId: img.sightingId,
      url,
      sha256: img.sha256,
      expiresInSec: SIGNED_URL_TTL_SEC,
    };
  }
}
