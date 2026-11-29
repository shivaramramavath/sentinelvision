import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { ModelVersionEntity } from '../../domain/entities/model-version.entity.js';
import type { ModelVersionHydratedDocument } from '../../infrastructure/schemas/model-version.schema.js';
import type { ModelVersionDto } from '../dto/model-version.dto.js';

@Injectable()
export class ModelVersionMapper extends BaseMapper<
  ModelVersionEntity,
  ModelVersionHydratedDocument,
  ModelVersionDto
> {
  toDomain(doc: ModelVersionHydratedDocument): ModelVersionEntity {
    return new ModelVersionEntity({
      id: String(doc._id),
      name: doc.name,
      version: doc.version,
      status: doc.status,
      metrics: doc.metrics ?? {},
      datasetSha256: doc.datasetSha256 ?? '',
      embeddingDim: doc.embeddingDim,
      embeddingVersion: doc.embeddingVersion,
      activatedBy: doc.activatedBy,
      activatedAt: doc.activatedAt,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  toPersistence(entity: ModelVersionEntity): Record<string, unknown> {
    return {
      name: entity.name,
      version: entity.version,
      status: entity.status,
      metrics: entity.metrics,
      datasetSha256: entity.datasetSha256,
      embeddingDim: entity.embeddingDim,
      embeddingVersion: entity.embeddingVersion,
      activatedBy: entity.activatedBy,
      activatedAt: entity.activatedAt,
    };
  }

  toDto(entity: ModelVersionEntity): ModelVersionDto {
    return {
      id: entity.id,
      name: entity.name,
      version: entity.version,
      status: entity.status,
      metrics: entity.metrics,
      datasetSha256: entity.datasetSha256,
      ...(entity.embeddingDim !== undefined
        ? { embeddingDim: entity.embeddingDim }
        : {}),
      ...(entity.embeddingVersion !== undefined
        ? { embeddingVersion: entity.embeddingVersion }
        : {}),
      ...(entity.activatedBy !== undefined
        ? { activatedBy: entity.activatedBy }
        : {}),
      ...(entity.activatedAt
        ? { activatedAt: entity.activatedAt.toISOString() }
        : {}),
      ...(entity.createdAt
        ? { createdAt: entity.createdAt.toISOString() }
        : {}),
    };
  }
}
