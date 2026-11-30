import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { SystemSettingMapper } from '../../application/mappers/system-setting.mapper.js';
import type { SystemSettingEntity } from '../../domain/entities/system-setting.entity.js';
import type { ISystemSettingRepository } from '../../domain/interfaces/system-setting-repository.interface.js';
import {
  SystemSetting,
  type SystemSettingDocument,
} from '../schemas/system-setting.schema.js';

@Injectable()
export class SystemSettingRepository
  extends BaseRepository<SystemSettingEntity, SystemSettingDocument>
  implements ISystemSettingRepository
{
  constructor(
    @InjectModel(SystemSetting.name) model: Model<SystemSettingDocument>,
    mapper: SystemSettingMapper,
  ) {
    super(model, mapper);
  }

  async upsertKey(
    key: string,
    value: unknown,
    updatedBy: string,
  ): Promise<SystemSettingEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { key },
        { $set: { value, updatedBy, deletedAt: null } },
        { upsert: true, returnDocument: 'after' },
      )
      .lean<SystemSettingDocument>()
      .exec();
    return this.mapper.toDomain(doc as SystemSettingDocument);
  }

  async listAll(): Promise<SystemSettingEntity[]> {
    return this.find({});
  }
}
