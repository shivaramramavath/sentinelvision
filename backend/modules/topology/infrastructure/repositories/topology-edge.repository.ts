import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { TopologyEdgeMapper } from '../../application/mappers/topology-edge.mapper.js';
import type { TopologyEdgeEntity } from '../../domain/entities/topology-edge.entity.js';
import type { ITopologyEdgeRepository } from '../../domain/interfaces/topology-edge-repository.interface.js';
import {
  TopologyEdge,
  type TopologyEdgeDocument,
} from '../schemas/topology-edge.schema.js';

@Injectable()
export class TopologyEdgeRepository
  extends BaseRepository<TopologyEdgeEntity, TopologyEdgeDocument>
  implements ITopologyEdgeRepository
{
  constructor(
    @InjectModel(TopologyEdge.name) model: Model<TopologyEdgeDocument>,
    mapper: TopologyEdgeMapper,
  ) {
    super(model, mapper);
  }

  async listAllActive(): Promise<TopologyEdgeEntity[]> {
    return this.find({}, { sort: { createdAt: -1 } });
  }

  async upsertByPair(
    fromCamera: string,
    toCamera: string,
    minTravelSec: number,
    maxTravelSec: number,
    ctx?: TxSessionContext,
  ): Promise<TopologyEdgeEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { fromCamera, toCamera },
        {
          $set: {
            fromCamera,
            toCamera,
            minTravelSec,
            maxTravelSec,
            deletedAt: null,
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
          session: this.getSession(ctx),
        },
      )
      .lean<TopologyEdgeDocument>()
      .exec();

    return this.mapper.toDomain(doc!);
  }
}
