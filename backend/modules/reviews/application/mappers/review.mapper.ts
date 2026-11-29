import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { ReviewEntity } from '../../domain/entities/review.entity.js';
import type { ReviewDocument } from '../../infrastructure/schemas/review.schema.js';

export interface ReviewDto {
  id: string;
  candidateId?: string;
  sightingId?: string;
  reviewerId: string;
  decision: 'confirmed' | 'rejected';
  note?: string;
  secondApproverId: string | null;
  createdAt: string;
}

@Injectable()
export class ReviewMapper extends BaseMapper<
  ReviewEntity,
  ReviewDocument,
  ReviewDto
> {
  toDomain(doc: ReviewDocument): ReviewEntity {
    return new ReviewEntity({
      id: String(doc._id),
      candidateId: doc.candidateId,
      sightingId: doc.sightingId,
      reviewerId: doc.reviewerId,
      decision: doc.decision,
      note: doc.note,
      secondApproverId: doc.secondApproverId ?? null,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: ReviewEntity): Record<string, unknown> {
    return {
      candidateId: entity.candidateId,
      sightingId: entity.sightingId,
      reviewerId: entity.reviewerId,
      decision: entity.decision,
      note: entity.note,
      secondApproverId: entity.secondApproverId,
    };
  }

  toDto(entity: ReviewEntity): ReviewDto {
    return {
      id: entity.id,
      candidateId: entity.candidateId,
      sightingId: entity.sightingId,
      reviewerId: entity.reviewerId,
      decision: entity.decision,
      note: entity.note,
      secondApproverId: entity.secondApproverId,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
