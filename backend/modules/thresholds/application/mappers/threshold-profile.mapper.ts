import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { ThresholdProfileEntity } from '../../domain/entities/threshold-profile.entity.js';
import type { ThresholdProfileHydratedDocument } from '../../infrastructure/schemas/threshold-profile.schema.js';
import type { ThresholdProfileDto } from '../dto/threshold-profile.dto.js';

@Injectable()
export class ThresholdProfileMapper extends BaseMapper<
  ThresholdProfileEntity,
  ThresholdProfileHydratedDocument,
  ThresholdProfileDto
> {
  toDomain(doc: ThresholdProfileHydratedDocument): ThresholdProfileEntity {
    return new ThresholdProfileEntity({
      id: String(doc._id),
      scope: doc.scope,
      scopeRef: doc.scopeRef,
      bands: doc.bands,
      reidOnlyBands: doc.reidOnlyBands,
      verify: doc.verify,
      active: doc.active,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  toPersistence(entity: ThresholdProfileEntity): Record<string, unknown> {
    return {
      scope: entity.scope,
      scopeRef: entity.scopeRef,
      bands: entity.bands,
      reidOnlyBands: entity.reidOnlyBands,
      verify: entity.verify,
      active: entity.active,
    };
  }

  toDto(entity: ThresholdProfileEntity): ThresholdProfileDto {
    return {
      id: entity.id,
      scope: entity.scope,
      ...(entity.scopeRef ? { scopeRef: entity.scopeRef } : {}),
      bands: entity.bands,
      reidOnlyBands: entity.reidOnlyBands,
      verify: entity.verify,
      active: entity.active,
    };
  }
}
