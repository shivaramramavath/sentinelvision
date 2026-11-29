import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { ReferenceImageEntity } from '../../domain/entities/reference-image.entity.js';
import type { ReferenceImageDocument } from '../../infrastructure/schemas/reference-image.schema.js';
import type { ReferenceDto } from '../dto/reference.dto.js';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

@Injectable()
export class ReferenceImageMapper extends BaseMapper<
  ReferenceImageEntity,
  ReferenceImageDocument,
  ReferenceDto
> {
  toDto(
    entity: ReferenceImageEntity,
    signedUrl = '',
    urlExpiresAt = new Date(Date.now() + 300_000).toISOString(),
  ): ReferenceDto {
    return {
      id: entity.id,
      caseId: entity.caseId,
      thumbUrl: signedUrl,
      url: signedUrl,
      urlExpiresAt,
      sha256: entity.sha256,
      width: entity.width,
      height: entity.height,
      bytes: entity.bytes,
      source: entity.source,
      enrollmentStatus: entity.enrollmentStatus,
      ...(entity.modalities !== undefined
        ? { modalities: entity.modalities }
        : {}),
      ...(entity.poseBin !== undefined ? { poseBin: entity.poseBin } : {}),
      ...(entity.rejectReason !== undefined
        ? { rejectReason: entity.rejectReason }
        : {}),
      createdAt: toIso(entity.createdAt),
    };
  }

  toDomain(doc: ReferenceImageDocument): ReferenceImageEntity {
    return ReferenceImageEntity.create({
      id: String(doc._id),
      caseId: doc.caseId,
      publicId: doc.publicId,
      sha256: doc.sha256,
      width: doc.width,
      height: doc.height,
      bytes: doc.bytes,
      source: doc.source,
      poseBin: doc.poseBin,
      quality: doc.quality,
      vectorIds: doc.vectorIds ?? [],
      modelVersion: doc.modelVersion,
      enrollmentStatus: doc.enrollmentStatus,
      modalities: doc.modalities,
      rejectReason: doc.rejectReason,
      uploadedBy: doc.uploadedBy,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(
    entity: Partial<ReferenceImageEntity>,
  ): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (entity.caseId !== undefined) out.caseId = entity.caseId;
    if (entity.publicId !== undefined) out.publicId = entity.publicId;
    if (entity.sha256 !== undefined) out.sha256 = entity.sha256;
    if (entity.width !== undefined) out.width = entity.width;
    if (entity.height !== undefined) out.height = entity.height;
    if (entity.bytes !== undefined) out.bytes = entity.bytes;
    if (entity.source !== undefined) out.source = entity.source;
    if (entity.poseBin !== undefined) out.poseBin = entity.poseBin;
    if (entity.quality !== undefined) out.quality = entity.quality;
    if (entity.vectorIds !== undefined) out.vectorIds = entity.vectorIds;
    if (entity.modelVersion !== undefined)
      out.modelVersion = entity.modelVersion;
    if (entity.enrollmentStatus !== undefined)
      out.enrollmentStatus = entity.enrollmentStatus;
    if (entity.modalities !== undefined) out.modalities = entity.modalities;
    if (entity.rejectReason !== undefined)
      out.rejectReason = entity.rejectReason;
    if (entity.uploadedBy !== undefined) out.uploadedBy = entity.uploadedBy;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }
}
