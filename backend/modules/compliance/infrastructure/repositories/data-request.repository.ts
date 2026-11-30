import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { DataRequestMapper } from '../../application/mappers/data-request.mapper.js';
import type { DataRequestEntity } from '../../domain/entities/data-request.entity.js';
import type { IDataRequestRepository } from '../../domain/interfaces/data-request-repository.interface.js';
import {
  DataRequest,
  type DataRequestDocument,
} from '../schemas/data-request.schema.js';

@Injectable()
export class DataRequestRepository
  extends BaseRepository<DataRequestEntity, DataRequestDocument>
  implements IDataRequestRepository
{
  constructor(
    @InjectModel(DataRequest.name) model: Model<DataRequestDocument>,
    mapper: DataRequestMapper,
  ) {
    super(model, mapper);
  }

  async listRecent(limit = 50): Promise<DataRequestEntity[]> {
    return this.find({}, { sort: { createdAt: -1 }, limit });
  }
}
