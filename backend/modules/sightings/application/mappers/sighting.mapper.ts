import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { SightingEntity } from '../../domain/entities/sighting.entity.js';
import type { SightingStatus } from '../../domain/enums/sighting.enums.js';
import type { SightingDocument } from '../../infrastructure/schemas/sighting.schema.js';

export interface SightingImageRefDto {
  id: string;
  kind: string;
  thumbUrl: string;
}

export interface SightingDto {
  id: string;
  caseId: string;
  cameraId: string;
  cameraName: string;
  location: { lat: number; lng: number };
  firstSeenUtc: string;
  lastSeenUtc: string;
  localDate: string;
  frameCount: number;
  candidateCount: number;
  bestProbability: number;
  band: string;
  status: SightingStatus;
  method?: 'auto' | 'human';
  reasons: string[];
  images: SightingImageRefDto[];
}

export function localDate(utc: Date | string, timeZone: string): string {
  const date = typeof utc === 'string' ? new Date(utc) : utc;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

@Injectable()
export class SightingMapper extends BaseMapper<
  SightingEntity,
  SightingDocument,
  SightingDto
> {
  toDomain(doc: SightingDocument): SightingEntity {
    return new SightingEntity({
      id: String(doc._id),
      caseId: doc.caseId,
      cameraId: doc.cameraId,
      firstSeenUtc: new Date(doc.firstSeenUtc),
      lastSeenUtc: new Date(doc.lastSeenUtc),
      frameCount: doc.frameCount ?? 1,
      candidateCount: doc.candidateCount ?? 1,
      location: doc.location ?? { lat: 0, lng: 0, cameraName: doc.cameraId },
      status: doc.status,
      decision: doc.decision ?? null,
      candidateIds: doc.candidateIds ?? [],
      bestProbability: doc.bestProbability ?? 0,
      band: doc.band ?? 'low',
      bestFaceQuality: doc.bestFaceQuality ?? 0,
      bestBodyQuality: doc.bestBodyQuality ?? 0,
      spotCheck: Boolean(doc.spotCheck),
      reviewedBy: doc.reviewedBy ?? null,
      reviewedAt: doc.reviewedAt ? new Date(doc.reviewedAt) : null,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: SightingEntity): Record<string, unknown> {
    return {
      caseId: entity.caseId,
      cameraId: entity.cameraId,
      firstSeenUtc: entity.firstSeenUtc,
      lastSeenUtc: entity.lastSeenUtc,
      frameCount: entity.frameCount,
      candidateCount: entity.candidateCount,
      location: entity.location,
      status: entity.status,
      decision: entity.decision,
      candidateIds: entity.candidateIds,
      bestProbability: entity.bestProbability,
      band: entity.band,
      bestFaceQuality: entity.bestFaceQuality,
      bestBodyQuality: entity.bestBodyQuality,
      spotCheck: entity.spotCheck,
      reviewedBy: entity.reviewedBy,
      reviewedAt: entity.reviewedAt,
    };
  }

  toDto(
    entity: SightingEntity,
    opts?: { timeZone?: string; images?: SightingImageRefDto[] },
  ): SightingDto {
    const tz = opts?.timeZone ?? 'UTC';
    return {
      id: entity.id,
      caseId: entity.caseId,
      cameraId: entity.cameraId,
      cameraName: entity.location.cameraName || entity.cameraId,
      location: { lat: entity.location.lat, lng: entity.location.lng },
      firstSeenUtc: entity.firstSeenUtc.toISOString(),
      lastSeenUtc: entity.lastSeenUtc.toISOString(),
      localDate: localDate(entity.firstSeenUtc, tz),
      frameCount: entity.frameCount,
      candidateCount: entity.candidateCount,
      bestProbability: entity.bestProbability,
      band: entity.band,
      status: entity.status,
      method: entity.decision?.method,
      reasons: entity.decision?.reasons ?? [],
      images: opts?.images ?? [],
    };
  }
}
