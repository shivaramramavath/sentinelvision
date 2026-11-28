import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { CameraDeviceMapper } from '../../application/mappers/camera-device.mapper.js';
import type { CameraDeviceEntity } from '../../domain/entities/camera-device.entity.js';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';
import type { IDeviceRepository } from '../../domain/interfaces/camera-device-repository.interface.js';
import {
  CameraDevice,
  type CameraDeviceDocument,
} from '../schemas/camera-device.schema.js';

@Injectable()
export class CameraDeviceRepository
  extends BaseRepository<CameraDeviceEntity, CameraDeviceDocument>
  implements IDeviceRepository
{
  constructor(
    @InjectModel(CameraDevice.name) model: Model<CameraDeviceDocument>,
    mapper: CameraDeviceMapper,
  ) {
    super(model, mapper);
  }

  async findActiveByOwner(ownerId: string): Promise<CameraDeviceEntity | null> {
    const doc = await this.model
      .findOne({
        ownerId,
        deletedAt: null,
        approvalStatus: {
          $in: [ApprovalStatus.Pending, ApprovalStatus.Approved],
        },
      })
      .sort({ createdAt: -1 })
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findLatestByOwner(ownerId: string): Promise<CameraDeviceEntity | null> {
    const doc = await this.model
      .findOne({ ownerId, deletedAt: null })
      .sort({ createdAt: -1 })
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async listByStatus(status?: ApprovalStatus): Promise<CameraDeviceEntity[]> {
    const filter: Record<string, unknown> = { deletedAt: null };
    if (status) filter.approvalStatus = status;
    const docs = await this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();
    return docs.map((d) => this.mapper.toDomain(d));
  }
}
