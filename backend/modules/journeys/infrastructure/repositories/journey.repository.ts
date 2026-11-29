import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { JourneyMapper } from '../../application/mappers/journey.mapper.js';
import type { JourneyEntity } from '../../domain/entities/journey.entity.js';
import type { IJourneyRepository } from '../../domain/interfaces/journey-repository.interface.js';
import type {
  JourneyPath,
  JourneyStep,
} from '../../domain/interfaces/journey-strategy.interface.js';
import { Journey, type JourneyDocument } from '../schemas/journey.schema.js';

@Injectable()
export class JourneyRepository
  extends BaseRepository<JourneyEntity, JourneyDocument>
  implements IJourneyRepository
{
  constructor(
    @InjectModel(Journey.name) model: Model<JourneyDocument>,
    mapper: JourneyMapper,
  ) {
    super(model, mapper);
  }

  async findByCaseId(caseId: string): Promise<JourneyEntity | null> {
    return this.findOne({ caseId });
  }

  async upsertByCaseId(data: {
    caseId: string;
    best: JourneyPath;
    alternatives: JourneyPath[];
    tentative: JourneyStep[];
    computedAt: Date;
  }): Promise<JourneyEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { caseId: data.caseId },
        {
          $set: {
            best: data.best,
            alternatives: data.alternatives,
            tentative: data.tentative,
            computedAt: data.computedAt,
            deletedAt: null,
          },
        },
        { upsert: true, new: true },
      )
      .lean<JourneyDocument>()
      .exec();
    return this.mapper.toDomain(doc);
  }
}
