import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { ReviewEntity } from '../entities/review.entity.js';

export interface IReviewRepository extends IRepository<ReviewEntity> {
  findLatestByCandidateId(candidateId: string): Promise<ReviewEntity | null>;
  findLatestBySightingId(sightingId: string): Promise<ReviewEntity | null>;
  setSecondApprover(
    id: string,
    secondApproverId: string,
  ): Promise<ReviewEntity | null>;
}
