import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { CandidateEntity } from '../../domain/entities/candidate.entity.js';
import type {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../../domain/enums/candidate.enums.js';
import type { CandidateDocument } from '../../infrastructure/schemas/candidate.schema.js';

export interface CandidateEvidenceRefDto {
  id: string;
  kind: string;
  thumbUrl?: string;
}

export interface CandidateDto {
  id: string;
  eventId: string;
  caseId: string;
  caseNumber: string;
  cameraId: string;
  cameraName: string;
  trackId: string;
  ts: string;
  tsUtc: string;
  location: { lat: number; lng: number } | null;
  probability: number;
  band: Band;
  modalities: Array<'face' | 'reid'>;
  status: CandidateStatus;
  evidenceStatus: EvidenceStatus;
  modelVersion: string;
  scores: Record<string, number>;
  evidence: CandidateEvidenceRefDto[];
  explanationText: string[];
  verification: Record<string, unknown> | null;
}

export function formatExplanationText(
  modalities: Array<'face' | 'reid'>,
  explanation: Record<string, unknown>,
): string[] {
  const lines: string[] = [];
  if (Array.isArray(explanation.reasons)) {
    for (const r of explanation.reasons.slice(0, 3)) {
      if (typeof r === 'string' && r.trim()) lines.push(r.trim());
    }
  }
  if (lines.length === 0) {
    if (modalities.includes('face') && modalities.includes('reid')) {
      lines.push('Face and body appearance matched');
    } else if (modalities.includes('face')) {
      lines.push('Face matched on available view');
    } else if (modalities.includes('reid')) {
      lines.push('Body appearance only');
    }
  }
  return lines.slice(0, 3);
}

@Injectable()
export class CandidateMapper extends BaseMapper<
  CandidateEntity,
  CandidateDocument,
  CandidateDto
> {
  toDomain(doc: CandidateDocument): CandidateEntity {
    return new CandidateEntity({
      id: String(doc._id),
      eventId: doc.eventId,
      caseId: doc.caseId,
      trackId: doc.trackId,
      cameraId: doc.cameraId,
      ts: new Date(doc.ts),
      tsUtc: new Date(doc.tsUtc ?? doc.ts),
      location: doc.location ?? null,
      scores: doc.scores ?? {},
      probability: doc.probability,
      band: doc.band,
      modalities: (doc.modalities ?? []) as Array<'face' | 'reid'>,
      status: doc.status,
      evidenceStatus: doc.evidenceStatus,
      modelVersion: doc.modelVersion,
      explanation: doc.explanation ?? {},
      cropKeys: doc.cropKeys ?? [],
      verification: doc.verification ?? null,
      sightingId: doc.sightingId ?? null,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: CandidateEntity): Record<string, unknown> {
    return {
      eventId: entity.eventId,
      caseId: entity.caseId,
      trackId: entity.trackId,
      cameraId: entity.cameraId,
      ts: entity.ts,
      tsUtc: entity.tsUtc,
      location: entity.location,
      scores: entity.scores,
      probability: entity.probability,
      band: entity.band,
      modalities: entity.modalities,
      status: entity.status,
      evidenceStatus: entity.evidenceStatus,
      modelVersion: entity.modelVersion,
      explanation: entity.explanation,
      cropKeys: entity.cropKeys,
      verification: entity.verification,
      sightingId: entity.sightingId,
    };
  }

  toDto(
    entity: CandidateEntity,
    meta?: {
      caseNumber?: string;
      cameraName?: string;
      evidence?: CandidateEvidenceRefDto[];
    },
  ): CandidateDto {
    return {
      id: entity.id,
      eventId: entity.eventId,
      caseId: entity.caseId,
      caseNumber: meta?.caseNumber ?? entity.caseId,
      cameraId: entity.cameraId,
      cameraName: meta?.cameraName ?? entity.cameraId,
      trackId: entity.trackId,
      ts: entity.ts.toISOString(),
      tsUtc: entity.tsUtc.toISOString(),
      location: entity.location,
      probability: entity.probability,
      band: entity.band,
      modalities: entity.modalities,
      status: entity.status,
      evidenceStatus: entity.evidenceStatus,
      modelVersion: entity.modelVersion,
      scores: entity.scores,
      evidence: meta?.evidence ?? [],
      explanationText: formatExplanationText(
        entity.modalities,
        entity.explanation,
      ),
      verification: entity.verification,
    };
  }
}
