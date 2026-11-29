import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import sharp from 'sharp';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { SightingImageKind } from '../../domain/enums/sighting.enums.js';
import type { ISightingImageRepository } from '../../domain/interfaces/sighting-image-repository.interface.js';
import { SIGHTING_IMAGE_REPOSITORY } from '../../sightings.tokens.js';
import type { ISightingImageService } from '../use-cases/merge-into-sighting.use-case.js';

@Injectable()
export class SightingImageService implements ISightingImageService {
  constructor(
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly imageRepo: ISightingImageRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
  ) {}

  async storeBestImagesForSighting(input: {
    sightingId: string;
    caseId: string;
    eventId: string;
    storeFace: boolean;
    storeBody: boolean;
    storeContext: boolean;
    faceQuality?: number;
    bodyQuality?: number;
  }): Promise<void> {
    const targets: Array<{
      kind: SightingImageKind;
      key: string;
      quality: number | null;
    }> = [];
    if (input.storeFace) {
      targets.push({
        kind: SightingImageKind.Face,
        key: `cand:${input.eventId}:face`,
        quality: input.faceQuality ?? null,
      });
    }
    if (input.storeBody) {
      targets.push({
        kind: SightingImageKind.Body,
        key: `cand:${input.eventId}:body`,
        quality: input.bodyQuality ?? null,
      });
    }
    if (input.storeContext) {
      targets.push({
        kind: SightingImageKind.Context,
        key: `cand:${input.eventId}:context`,
        quality: null,
      });
    }

    let thumbSource: Buffer | null = null;

    for (const target of targets) {
      const raw = await this.redis.getBuffer(target.key);
      if (!raw || raw.length === 0) continue;

      const sanitized = await sharp(raw).rotate().png().toBuffer();
      if (!thumbSource && target.kind !== SightingImageKind.Context) {
        thumbSource = sanitized;
      }

      await this.uploadAndRecord({
        sightingId: input.sightingId,
        caseId: input.caseId,
        kind: target.kind,
        buffer: sanitized,
        quality: target.quality,
      });
    }

    if (thumbSource) {
      const thumbBuf = await sharp(thumbSource)
        .resize(160, 160, { fit: 'cover' })
        .png()
        .toBuffer();
      await this.uploadAndRecord({
        sightingId: input.sightingId,
        caseId: input.caseId,
        kind: SightingImageKind.Thumb,
        buffer: thumbBuf,
        quality: null,
      });
    }
  }

  async deleteImagesForSighting(sightingId: string): Promise<void> {
    const deleted = await this.imageRepo.softDeleteBySightingId(sightingId);
    await Promise.all(
      deleted.map((img) =>
        this.storage.delete(img.publicId).catch(() => undefined),
      ),
    );
  }

  private async uploadAndRecord(input: {
    sightingId: string;
    caseId: string;
    kind: SightingImageKind;
    buffer: Buffer;
    quality: number | null;
  }): Promise<void> {
    const sha256 = createHash('sha256').update(input.buffer).digest('hex');
    const uploaded = await this.storage.upload(input.buffer, {
      folder: `sightings/${input.caseId}/${input.sightingId}`,
      resourceType: 'image',
    });

    const saved = await this.imageRepo.upsertByKind(
      input.sightingId,
      input.kind,
      {
        sightingId: input.sightingId,
        caseId: input.caseId,
        kind: input.kind,
        publicId: uploaded.publicId,
        sha256,
        quality: input.quality,
        ledgerSeq: null,
      },
    );

    await this.auditWriter.record({
      type: AuditEventType.EvidenceAccessed,
      subjectType: 'sighting_image',
      subjectId: saved.id,
      payload: {
        action: 'stored',
        sightingId: input.sightingId,
        caseId: input.caseId,
        kind: input.kind,
        sha256,
        publicId: uploaded.publicId,
      },
    });
  }
}
