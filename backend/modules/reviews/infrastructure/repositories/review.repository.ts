import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { ReviewMapper } from '../../application/mappers/review.mapper.js';
import type { ReviewEntity } from '../../domain/entities/review.entity.js';
import type { IReviewRepository } from '../../domain/interfaces/review-repository.interface.js';
import { Review, type ReviewDocument } from '../schemas/review.schema.js';

@Injectable()
export class ReviewRepository
  extends BaseRepository<ReviewEntity, ReviewDocument>
  implements IReviewRepository
{
  constructor(
    @InjectModel(Review.name) model: Model<ReviewDocument>,
    mapper: ReviewMapper,
  ) {
    super(model, mapper);
  }

  async findLatestByCandidateId(
    candidateId: string,
  ): Promise<ReviewEntity | null> {
    const doc = await this.model
      .findOne({ candidateId, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean<ReviewDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findLatestBySightingId(
    sightingId: string,
  ): Promise<ReviewEntity | null> {
    const doc = await this.model
      .findOne({ sightingId, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean<ReviewDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async setSecondApprover(
    id: string,
    secondApproverId: string,
  ): Promise<ReviewEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deletedAt: null },
        { $set: { secondApproverId } },
        { new: true },
      )
      .lean<ReviewDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }
}
