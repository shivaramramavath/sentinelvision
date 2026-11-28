import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { CameraMapper } from '../../application/mappers/camera.mapper.js';
import type { CameraEntity } from '../../domain/entities/camera.entity.js';
import type {
  CameraStatus,
  CameraType,
} from '../../domain/enums/camera.enums.js';
import type {
  BoundingBox,
  CursorCamerasResult,
  ICameraRepository,
  ListCamerasQuery,
} from '../../domain/interfaces/camera-repository.interface.js';
import { Camera, type CameraDocument } from '../schemas/camera.schema.js';

@Injectable()
export class CameraRepository
  extends BaseRepository<CameraEntity, CameraDocument>
  implements ICameraRepository
{
  constructor(
    @InjectModel(Camera.name) model: Model<CameraDocument>,
    private readonly mapper: CameraMapper,
  ) {
    super(model);
  }

  protected toEntity(doc: CameraDocument): CameraEntity {
    return this.mapper.fromPersistence(doc);
  }

  protected toDocument(entity: Partial<CameraEntity>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (entity.type !== undefined) out.type = entity.type;
    if (entity.name !== undefined) out.name = entity.name;
    if (entity.description !== undefined) out.description = entity.description;
    if (entity.lat !== undefined && entity.lng !== undefined) {
      out.location = { type: 'Point', coordinates: [entity.lng, entity.lat] };
    }
    if (entity.heading !== undefined) out.heading = entity.heading;
    if (entity.fovDeg !== undefined) out.fovDeg = entity.fovDeg;
    if (entity.rangeM !== undefined) out.rangeM = entity.rangeM;
    if (entity.rtspUrlEncrypted !== undefined) {
      out.rtspUrlEncrypted = entity.rtspUrlEncrypted;
    }
    if (entity.deviceId !== undefined) out.deviceId = entity.deviceId;
    if (entity.clockOffsetMs !== undefined) {
      out.clockOffsetMs = entity.clockOffsetMs;
    }
    if (entity.status !== undefined) out.status = entity.status;
    if (entity.lastHeartbeatAt !== undefined) {
      out.lastHeartbeatAt = entity.lastHeartbeatAt;
    }
    if (entity.createdBy !== undefined) out.createdBy = entity.createdBy;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }

  override async findById(id: string): Promise<CameraEntity | null> {
    const doc = await this.model.findOne({ _id: id, deletedAt: null }).exec();
    return doc ? this.toEntity(doc) : null;
  }

  async findByName(name: string): Promise<CameraEntity | null> {
    const doc = await this.model
      .findOne({ name: name.trim(), deletedAt: null })
      .exec();
    return doc ? this.toEntity(doc) : null;
  }

  async findInBbox(
    bbox: BoundingBox,
    filter?: { type?: CameraType; status?: CameraStatus },
  ): Promise<CameraEntity[]> {
    const query: Record<string, unknown> = {
      deletedAt: null,
      location: {
        $geoWithin: {
          $box: [
            [bbox.minLng, bbox.minLat],
            [bbox.maxLng, bbox.maxLat],
          ],
        },
      },
    };
    if (filter?.type) query.type = filter.type;
    if (filter?.status) query.status = filter.status;

    const docs = await this.model.find(query).sort({ _id: 1 }).exec();
    return docs.map((d) => this.toEntity(d));
  }

  async findByStatus(status: CameraStatus): Promise<CameraEntity[]> {
    const docs = await this.model
      .find({ status, deletedAt: null })
      .sort({ _id: 1 })
      .exec();
    return docs.map((d) => this.toEntity(d));
  }

  async listCursor(query: ListCamerasQuery): Promise<CursorCamerasResult> {
    const filter: Record<string, unknown> = { deletedAt: null };
    if (query.type) filter.type = query.type;
    if (query.status) filter.status = query.status;
    if (query.bbox) {
      filter.location = {
        $geoWithin: {
          $box: [
            [query.bbox.minLng, query.bbox.minLat],
            [query.bbox.maxLng, query.bbox.maxLat],
          ],
        },
      };
    }
    if (query.cursor && Types.ObjectId.isValid(query.cursor)) {
      filter._id = { $gt: new Types.ObjectId(query.cursor) };
    }

    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const docs = await this.model
      .find(filter)
      .sort({ _id: 1 })
      .limit(limit + 1)
      .exec();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const items = sliced.map((d) => this.toEntity(d));
    const nextCursor = hasMore ? items[items.length - 1]!.id : null;

    return { items, nextCursor };
  }

  async findAllForMap(): Promise<CameraEntity[]> {
    const docs = await this.model
      .find({ deletedAt: null })
      .sort({ _id: 1 })
      .exec();
    return docs.map((d) => this.toEntity(d));
  }

  async softDelete(id: string): Promise<CameraEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deletedAt: null },
        { $set: { deletedAt: new Date() } },
        { new: true },
      )
      .exec();
    return doc ? this.toEntity(doc) : null;
  }
}
