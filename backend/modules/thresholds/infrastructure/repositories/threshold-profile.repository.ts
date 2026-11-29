import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { ThresholdProfileMapper } from '../../application/mappers/threshold-profile.mapper.js';
import type {
  Bands,
  ThresholdProfileEntity,
  ThresholdScope,
  VerifyThresholds,
} from '../../domain/entities/threshold-profile.entity.js';
import type { IThresholdProfileRepository } from '../../domain/interfaces/threshold-profile-repository.interface.js';
import {
  ThresholdProfileDocument,
  type ThresholdProfileHydratedDocument,
} from '../schemas/threshold-profile.schema.js';

@Injectable()
export class ThresholdProfileRepository
  extends BaseRepository<
    ThresholdProfileEntity,
    ThresholdProfileHydratedDocument
  >
  implements IThresholdProfileRepository
{
  constructor(
    @InjectModel(ThresholdProfileDocument.name)
    model: Model<ThresholdProfileHydratedDocument>,
    mapper: ThresholdProfileMapper,
  ) {
    super(model, mapper);
  }

  async findActiveDefault(): Promise<ThresholdProfileEntity | null> {
    const doc = await this.model
      .findOne({ scope: 'default', active: true, deletedAt: null })
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async upsertDefault(input: {
    scope: ThresholdScope;
    scopeRef?: string;
    bands: Bands;
    reidOnlyBands: Bands;
    verify: VerifyThresholds;
    active: boolean;
  }): Promise<ThresholdProfileEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { scope: input.scope, scopeRef: input.scopeRef ?? null },
        {
          $set: {
            bands: input.bands,
            reidOnlyBands: input.reidOnlyBands,
            verify: input.verify,
            active: input.active,
            deletedAt: null,
          },
        },
        { upsert: true, new: true },
      )
      .exec();
    return this.mapper.toDomain(doc);
  }
}
