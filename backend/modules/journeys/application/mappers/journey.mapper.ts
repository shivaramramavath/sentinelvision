import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { JourneyEntity } from '../../domain/entities/journey.entity.js';
import type {
  JourneyPath,
  JourneyStep,
  JourneyStepStatus,
} from '../../domain/interfaces/journey-strategy.interface.js';
import type { JourneyDocument } from '../../infrastructure/schemas/journey.schema.js';

export interface JourneyStepDto {
  sightingId: string;
  candidateId: string;
  cameraId: string;
  cameraName: string;
  lat: number;
  lng: number;
  ts: string;
  band: string;
  status: JourneyStepStatus;
  method?: 'auto' | 'human';
  legNote?: string;
  gapHours?: number;
  thumbUrl?: string;
}

export interface JourneySegmentDto {
  start: string;
  end: string;
  sightingIds: string[];
  dayLabel: string;
}

export interface JourneyPathDto {
  score: number;
  steps: JourneyStepDto[];
  segments: JourneySegmentDto[];
}

export interface JourneyDto {
  caseId: string;
  best: JourneyPathDto;
  alternatives: JourneyPathDto[];
  tentative: JourneyStepDto[];
  computedAt: string;
}

function mapStep(step: JourneyStep): JourneyStepDto {
  return {
    ...step,
    ts: new Date(step.ts).toISOString(),
  };
}

function mapPath(path: JourneyPath): JourneyPathDto {
  return {
    score: path.score,
    steps: (path.steps ?? []).map(mapStep),
    segments: (path.segments ?? []).map((seg) => ({
      start: new Date(seg.start).toISOString(),
      end: new Date(seg.end).toISOString(),
      sightingIds: seg.sightingIds,
      dayLabel: seg.dayLabel,
    })),
  };
}

@Injectable()
export class JourneyMapper extends BaseMapper<
  JourneyEntity,
  JourneyDocument,
  JourneyDto
> {
  toDomain(doc: JourneyDocument): JourneyEntity {
    return new JourneyEntity({
      id: String(doc._id),
      caseId: doc.caseId,
      best: doc.best ?? { score: 0, steps: [], segments: [] },
      alternatives: doc.alternatives ?? [],
      tentative: doc.tentative ?? [],
      computedAt: new Date(doc.computedAt),
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: JourneyEntity): Record<string, unknown> {
    return {
      caseId: entity.caseId,
      best: entity.best,
      alternatives: entity.alternatives,
      tentative: entity.tentative,
      computedAt: entity.computedAt,
    };
  }

  toDto(entity: JourneyEntity): JourneyDto {
    return {
      caseId: entity.caseId,
      best: mapPath(entity.best),
      alternatives: entity.alternatives.map(mapPath),
      tentative: entity.tentative.map(mapStep),
      computedAt: entity.computedAt.toISOString(),
    };
  }
}
