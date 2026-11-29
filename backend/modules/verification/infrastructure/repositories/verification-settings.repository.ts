import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { VerificationSettingsMapper } from '../../application/mappers/verification-settings.mapper.js';
import type { VerificationSettingsEntity } from '../../domain/entities/verification-settings.entity.js';
import type { IVerificationSettingsRepository } from '../../domain/interfaces/verification-settings-repository.interface.js';
import {
  VerificationSettings,
  type VerificationSettingsDocument,
} from '../schemas/verification-settings.schema.js';

@Injectable()
export class VerificationSettingsRepository
  extends BaseRepository<
    VerificationSettingsEntity,
    VerificationSettingsDocument
  >
  implements IVerificationSettingsRepository
{
  constructor(
    @InjectModel(VerificationSettings.name)
    model: Model<VerificationSettingsDocument>,
    mapper: VerificationSettingsMapper,
  ) {
    super(model, mapper);
  }

  async getSingleton(): Promise<VerificationSettingsEntity> {
    const doc = await this.model
      .findOneAndUpdate(
        { key: 'singleton' },
        {
          $setOnInsert: {
            key: 'singleton',
            globalEnabled: true,
            spotCheckRate: 0.1,
            thresholds: { auto: 0.9, faceOnlyStrict: 0.95, margin: 0.12 },
            segmentGapHours: 6,
            dwellMergeMinutes: 5,
            overrideRateLimit: 0.15,
            overrideWindow: 50,
            reminderMinutes: 10,
            escalationMinutes: 30,
            deletedAt: null,
          },
        },
        { upsert: true, new: true },
      )
      .lean<VerificationSettingsDocument>()
      .exec();
    return this.mapper.toDomain(doc);
  }

  async updateSingleton(
    patch: Partial<
      Omit<
        VerificationSettingsEntity,
        'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'
      >
    >,
    ctx?: TxSessionContext,
  ): Promise<VerificationSettingsEntity> {
    const session = this.getSession(ctx);
    const doc = await this.model
      .findOneAndUpdate(
        { key: 'singleton' },
        { $set: patch },
        { upsert: true, new: true, ...(session ? { session } : {}) },
      )
      .lean<VerificationSettingsDocument>()
      .exec();
    return this.mapper.toDomain(doc);
  }
}
