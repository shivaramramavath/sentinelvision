import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { TrainingDatasetMapper } from '../../application/mappers/training-dataset.mapper.js';
import type { TrainingDatasetEntity } from '../../domain/entities/training-dataset.entity.js';
import type { ITrainingDatasetRepository } from '../../domain/interfaces/training-dataset-repository.interface.js';
import {
  TrainingDataset,
  type TrainingDatasetDocument,
} from '../schemas/training-dataset.schema.js';

@Injectable()
export class TrainingDatasetRepository
  extends BaseRepository<TrainingDatasetEntity, TrainingDatasetDocument>
  implements ITrainingDatasetRepository
{
  constructor(
    @InjectModel(TrainingDataset.name)
    model: Model<TrainingDatasetDocument>,
    mapper: TrainingDatasetMapper,
  ) {
    super(model, mapper);
  }

  async listRecent(limit = 20): Promise<TrainingDatasetEntity[]> {
    return this.find({}, { sort: { createdAt: -1 }, limit });
  }

  async deleteExpiredOrCase(
    now: Date,
    withdrawnCaseIds: string[],
  ): Promise<number> {
    const orClauses: Record<string, unknown>[] = [{ expiresAt: { $lte: now } }];
    if (withdrawnCaseIds.length > 0) {
      orClauses.push({ caseIds: { $in: withdrawnCaseIds } });
    }
    const res = await this.model
      .updateMany(
        { deletedAt: null, $or: orClauses },
        { $set: { deletedAt: now } },
      )
      .exec();
    return res.modifiedCount;
  }
}
