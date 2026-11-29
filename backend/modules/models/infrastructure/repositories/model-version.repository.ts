import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { ModelVersionMapper } from '../../application/mappers/model-version.mapper.js';
import type { ModelVersionEntity } from '../../domain/entities/model-version.entity.js';
import type { IModelVersionRepository } from '../../domain/interfaces/model-version-repository.interface.js';
import {
  ModelVersionDocument,
  type ModelVersionHydratedDocument,
} from '../schemas/model-version.schema.js';

@Injectable()
export class ModelVersionRepository
  extends BaseRepository<ModelVersionEntity, ModelVersionHydratedDocument>
  implements IModelVersionRepository
{
  constructor(
    @InjectModel(ModelVersionDocument.name)
    model: Model<ModelVersionHydratedDocument>,
    mapper: ModelVersionMapper,
  ) {
    super(model, mapper);
  }

  async listAll(name?: string): Promise<ModelVersionEntity[]> {
    const query = name ? { name } : {};
    const docs = await this.model.find(query).sort({ createdAt: -1 }).exec();
    return docs.map((d) => this.mapper.toDomain(d));
  }

  async findByNameAndVersion(
    name: string,
    version: string,
  ): Promise<ModelVersionEntity | null> {
    const doc = await this.model.findOne({ name, version }).exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findActiveByName(name: string): Promise<ModelVersionEntity | null> {
    const doc = await this.model.findOne({ name, status: 'active' }).exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findLatestRetiredByName(
    name: string,
  ): Promise<ModelVersionEntity | null> {
    const doc = await this.model
      .findOne({ name, status: 'retired' })
      .sort({ activatedAt: -1, updatedAt: -1 })
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async upsertPending(input: {
    name: string;
    version: string;
    metrics: Record<string, number>;
    datasetSha256: string;
    embeddingDim?: number;
    embeddingVersion?: string;
  }): Promise<ModelVersionEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { name: input.name, version: input.version },
        {
          $setOnInsert: { status: 'pending' },
          $set: {
            metrics: input.metrics,
            datasetSha256: input.datasetSha256,
            ...(input.embeddingDim !== undefined
              ? { embeddingDim: input.embeddingDim }
              : {}),
            ...(input.embeddingVersion !== undefined
              ? { embeddingVersion: input.embeddingVersion }
              : {}),
          },
        },
        { upsert: true, new: true },
      )
      .exec();
    return this.mapper.toDomain(doc);
  }

  async retireActiveForName(name: string): Promise<void> {
    await this.model
      .updateMany({ name, status: 'active' }, { $set: { status: 'retired' } })
      .exec();
  }

  async markActive(
    name: string,
    version: string,
    actorId: string,
    at: Date,
  ): Promise<ModelVersionEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { name, version },
        {
          $set: {
            status: 'active',
            activatedBy: actorId,
            activatedAt: at,
          },
        },
        { new: true },
      )
      .exec();
    if (!doc) {
      throw new Error(`Model version ${name}@${version} not found`);
    }
    return this.mapper.toDomain(doc);
  }
}
