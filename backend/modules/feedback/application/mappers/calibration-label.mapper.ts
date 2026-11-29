import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { CalibrationLabelEntity } from '../../domain/entities/calibration-label.entity.js';
import type { CalibrationLabelDocument } from '../../infrastructure/schemas/calibration-label.schema.js';

export interface CalibrationLabelDto {
  id: string;
  caseId: string;
  candidateId?: string;
  sightingId?: string;
  features: Record<string, number>;
  label: 0 | 1;
  source: string;
  createdAt: string;
}

@Injectable()
export class CalibrationLabelMapper extends BaseMapper<
  CalibrationLabelEntity,
  CalibrationLabelDocument,
  CalibrationLabelDto
> {
  toDomain(doc: CalibrationLabelDocument): CalibrationLabelEntity {
    return new CalibrationLabelEntity({
      id: String(doc._id),
      caseId: doc.caseId,
      candidateId: doc.candidateId,
      sightingId: doc.sightingId,
      features: doc.features ?? {},
      label: doc.label,
      source: doc.source,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: CalibrationLabelEntity): Record<string, unknown> {
    return {
      caseId: entity.caseId,
      candidateId: entity.candidateId,
      sightingId: entity.sightingId,
      features: entity.features,
      label: entity.label,
      source: entity.source,
    };
  }

  toDto(entity: CalibrationLabelEntity): CalibrationLabelDto {
    return {
      id: entity.id,
      caseId: entity.caseId,
      candidateId: entity.candidateId,
      sightingId: entity.sightingId,
      features: entity.features,
      label: entity.label,
      source: entity.source,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
