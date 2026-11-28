import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { TopologyEdgeEntity } from '../../domain/entities/topology-edge.entity.js';
import type { TopologyEdgeDocument } from '../../infrastructure/schemas/topology-edge.schema.js';
import type { TopologyEdgeDto } from '../dto/topology-edge.dto.js';

@Injectable()
export class TopologyEdgeMapper extends BaseMapper<
  TopologyEdgeEntity,
  TopologyEdgeDocument,
  TopologyEdgeDto
> {
  toDto(entity: TopologyEdgeEntity): TopologyEdgeDto {
    return {
      id: entity.id,
      fromCamera: entity.fromCamera,
      toCamera: entity.toCamera,
      minTravelSec: entity.minTravelSec,
      maxTravelSec: entity.maxTravelSec,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  toDomain(doc: TopologyEdgeDocument): TopologyEdgeEntity {
    return TopologyEdgeEntity.create({
      id: String(doc._id),
      fromCamera: doc.fromCamera,
      toCamera: doc.toCamera,
      minTravelSec: doc.minTravelSec,
      maxTravelSec: doc.maxTravelSec,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: Partial<TopologyEdgeEntity>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (entity.fromCamera !== undefined) out.fromCamera = entity.fromCamera;
    if (entity.toCamera !== undefined) out.toCamera = entity.toCamera;
    if (entity.minTravelSec !== undefined)
      out.minTravelSec = entity.minTravelSec;
    if (entity.maxTravelSec !== undefined)
      out.maxTravelSec = entity.maxTravelSec;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }
}
