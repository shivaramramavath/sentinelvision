import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { DataRequestEntity } from '../../domain/entities/data-request.entity.js';
import type { DataRequestDocument } from '../../infrastructure/schemas/data-request.schema.js';

export interface DataRequestDto {
  id: string;
  type: 'access' | 'erasure';
  subjectRef: string;
  status: 'open' | 'in_progress' | 'done' | 'rejected';
  handledBy?: string;
  notes?: string;
  createdAt: string;
}

@Injectable()
export class DataRequestMapper extends BaseMapper<
  DataRequestEntity,
  DataRequestDocument,
  DataRequestDto
> {
  toDomain(doc: DataRequestDocument): DataRequestEntity {
    return new DataRequestEntity({
      id: String(doc._id),
      type: doc.type,
      subjectRef: doc.subjectRef,
      status: doc.status,
      handledBy: doc.handledBy,
      notes: doc.notes,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: DataRequestEntity): Partial<DataRequestDocument> {
    return {
      type: entity.type,
      subjectRef: entity.subjectRef,
      status: entity.status,
      handledBy: entity.handledBy,
      notes: entity.notes,
      deletedAt: entity.deletedAt,
    };
  }

  toDto(entity: DataRequestEntity): DataRequestDto {
    return {
      id: entity.id,
      type: entity.type,
      subjectRef: entity.subjectRef,
      status: entity.status,
      handledBy: entity.handledBy,
      notes: entity.notes,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
