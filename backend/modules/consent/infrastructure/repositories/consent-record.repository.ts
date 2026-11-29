import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { ConsentRecordMapper } from '../../application/mappers/consent-record.mapper.js';
import type { ConsentRecordEntity } from '../../domain/entities/consent-record.entity.js';
import type { IConsentRecordRepository } from '../../domain/interfaces/consent-record-repository.interface.js';
import {
  ConsentRecord,
  type ConsentRecordDocument,
} from '../schemas/consent-record.schema.js';

@Injectable()
export class ConsentRecordRepository
  extends BaseRepository<ConsentRecordEntity, ConsentRecordDocument>
  implements IConsentRecordRepository
{
  constructor(
    @InjectModel(ConsentRecord.name) model: Model<ConsentRecordDocument>,
    mapper: ConsentRecordMapper,
  ) {
    super(model, mapper);
  }

  async findLatestByCameraId(
    cameraId: string,
  ): Promise<ConsentRecordEntity | null> {
    const doc = await this.model
      .findOne({ cameraId, deletedAt: null })
      .sort({ validTo: -1, createdAt: -1 })
      .lean<ConsentRecordDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findLatestByCameraIds(
    cameraIds: string[],
  ): Promise<Map<string, ConsentRecordEntity>> {
    const map = new Map<string, ConsentRecordEntity>();
    if (cameraIds.length === 0) return map;

    const docs = await this.model
      .find({ cameraId: { $in: cameraIds }, deletedAt: null })
      .sort({ validTo: -1, createdAt: -1 })
      .lean<ConsentRecordDocument[]>()
      .exec();

    for (const doc of docs) {
      if (!map.has(doc.cameraId)) {
        map.set(doc.cameraId, this.mapper.toDomain(doc));
      }
    }
    return map;
  }

  async revokeActiveForCamera(
    cameraId: string,
    actorId: string,
    at: Date,
  ): Promise<ConsentRecordEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { cameraId, deletedAt: null, revokedAt: null },
        { $set: { revokedAt: at, revokedBy: actorId } },
        { sort: { validTo: -1, createdAt: -1 }, returnDocument: 'after' },
      )
      .lean<ConsentRecordDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findExpiringSoon(
    now: Date,
    until: Date,
  ): Promise<ConsentRecordEntity[]> {
    const docs = await this.model
      .find({
        deletedAt: null,
        revokedAt: null,
        validTo: { $gte: now, $lte: until },
      })
      .lean<ConsentRecordDocument[]>()
      .exec();
    return docs.map((d) => this.mapper.toDomain(d));
  }
}
