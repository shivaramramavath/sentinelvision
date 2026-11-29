import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { SightingImageEntity } from '../../domain/entities/sighting-image.entity.js';
import type { SightingImageKind } from '../../domain/enums/sighting.enums.js';
import type { SightingImageDocument } from '../../infrastructure/schemas/sighting-image.schema.js';

export interface SightingImageDto {
  id: string;
  sightingId: string;
  caseId: string;
  kind: SightingImageKind;
  sha256: string;
  quality: number | null;
  ledgerSeq: number | null;
}

@Injectable()
export class SightingImageMapper extends BaseMapper<
  SightingImageEntity,
  SightingImageDocument,
  SightingImageDto
> {
  toDomain(doc: SightingImageDocument): SightingImageEntity {
    return new SightingImageEntity({
      id: String(doc._id),
      sightingId: doc.sightingId,
      caseId: doc.caseId,
      kind: doc.kind,
      publicId: doc.publicId,
      sha256: doc.sha256,
      quality: doc.quality ?? null,
      ledgerSeq: doc.ledgerSeq ?? null,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: SightingImageEntity): Record<string, unknown> {
    return {
      sightingId: entity.sightingId,
      caseId: entity.caseId,
      kind: entity.kind,
      publicId: entity.publicId,
      sha256: entity.sha256,
      quality: entity.quality,
      ledgerSeq: entity.ledgerSeq,
    };
  }

  toDto(entity: SightingImageEntity): SightingImageDto {
    return {
      id: entity.id,
      sightingId: entity.sightingId,
      caseId: entity.caseId,
      kind: entity.kind,
      sha256: entity.sha256,
      quality: entity.quality,
      ledgerSeq: entity.ledgerSeq,
    };
  }
}
