import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { TrainingDatasetEntity } from '../../domain/entities/training-dataset.entity.js';
import type { TrainingDatasetDto } from '../../domain/interfaces/learning-policies.interface.js';
import type { TrainingDatasetDocument } from '../../infrastructure/schemas/training-dataset.schema.js';

@Injectable()
export class TrainingDatasetMapper extends BaseMapper<
  TrainingDatasetEntity,
  TrainingDatasetDocument,
  TrainingDatasetDto
> {
  toDomain(doc: TrainingDatasetDocument): TrainingDatasetEntity {
    return new TrainingDatasetEntity({
      id: String(doc._id),
      version: doc.version,
      manifestSha256: doc.manifestSha256,
      counts: doc.counts ?? {},
      caseIds: doc.caseIds ?? [],
      splits: doc.splits ?? {},
      createdBy: doc.createdBy,
      expiresAt: doc.expiresAt,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(
    entity: TrainingDatasetEntity,
  ): Partial<TrainingDatasetDocument> {
    return {
      version: entity.version,
      manifestSha256: entity.manifestSha256,
      counts: entity.counts,
      caseIds: entity.caseIds,
      splits: entity.splits,
      createdBy: entity.createdBy,
      expiresAt: entity.expiresAt,
      deletedAt: entity.deletedAt,
    };
  }

  toDto(entity: TrainingDatasetEntity): TrainingDatasetDto {
    return {
      id: entity.id,
      version: entity.version,
      manifestSha256: entity.manifestSha256,
      counts: entity.counts,
      caseIds: entity.caseIds,
      splits: entity.splits,
      createdBy: entity.createdBy,
      expiresAt: entity.expiresAt?.toISOString(),
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
