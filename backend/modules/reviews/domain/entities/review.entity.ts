import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export type ReviewDecision = 'confirmed' | 'rejected';

export interface ReviewProps {
  id: string;
  candidateId?: string;
  sightingId?: string;
  reviewerId: string;
  decision: ReviewDecision;
  note?: string;
  secondApproverId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class ReviewEntity extends BaseEntity {
  readonly candidateId?: string;
  readonly sightingId?: string;
  readonly reviewerId: string;
  readonly decision: ReviewDecision;
  readonly note?: string;
  readonly secondApproverId: string | null;

  constructor(props: ReviewProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.candidateId = props.candidateId;
    this.sightingId = props.sightingId;
    this.reviewerId = props.reviewerId;
    this.decision = props.decision;
    this.note = props.note;
    this.secondApproverId = props.secondApproverId ?? null;
  }
}
