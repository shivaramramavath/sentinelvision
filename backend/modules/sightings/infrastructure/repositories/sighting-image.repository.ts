import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { SightingImageMapper } from '../../application/mappers/sighting-image.mapper.js';
import type { SightingImageEntity } from '../../domain/entities/sighting-image.entity.js';
import type { SightingImageKind } from '../../domain/enums/sighting.enums.js';
import type { ISightingImageRepository } from '../../domain/interfaces/sighting-image-repository.interface.js';
import {
  SightingImage,
  type SightingImageDocument,
} from '../schemas/sighting-image.schema.js';

@Injectable()
export class SightingImageRepository
  extends BaseRepository<SightingImageEntity, SightingImageDocument>
  implements ISightingImageRepository
{
  constructor(
    @InjectModel(SightingImage.name) model: Model<SightingImageDocument>,
    mapper: SightingImageMapper,
  ) {
    super(model, mapper);
  }

  async findBySightingId(sightingId: string): Promise<SightingImageEntity[]> {
    return this.find({ sightingId }, { sort: { createdAt: 1 } });
  }

  async findBySightingIds(
    sightingIds: string[],
  ): Promise<Record<string, SightingImageEntity[]>> {
    if (sightingIds.length === 0) return {};
    const rows = await this.find(
      { sightingId: { $in: sightingIds } },
      { sort: { createdAt: 1 } },
    );
    const grouped: Record<string, SightingImageEntity[]> = {};
    for (const row of rows) {
      const list = grouped[row.sightingId] ?? [];
      list.push(row);
      grouped[row.sightingId] = list;
    }
    return grouped;
  }

  async upsertByKind(
    sightingId: string,
    kind: SightingImageKind,
    data: Omit<
      SightingImageEntity,
      'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'
    >,
    ctx?: TxSessionContext,
  ): Promise<SightingImageEntity> {
    const session = this.getSession(ctx);
    const doc = await this.model
      .findOneAndUpdate(
        { sightingId, kind, deletedAt: null },
        {
          $set: {
            caseId: data.caseId,
            publicId: data.publicId,
            sha256: data.sha256,
            quality: data.quality,
            ledgerSeq: data.ledgerSeq,
            deletedAt: null,
          },
        },
        { upsert: true, new: true, ...(session ? { session } : {}) },
      )
      .lean<SightingImageDocument>()
      .exec();
    return this.mapper.toDomain(doc);
  }

  async softDeleteBySightingId(
    sightingId: string,
  ): Promise<SightingImageEntity[]> {
    const existing = await this.findBySightingId(sightingId);
    if (existing.length > 0) {
      await this.model
        .updateMany(
          { sightingId, deletedAt: null },
          { $set: { deletedAt: new Date() } },
        )
        .exec();
    }
    return existing;
  }
}
