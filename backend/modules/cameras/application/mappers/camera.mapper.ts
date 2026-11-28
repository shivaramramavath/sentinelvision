import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { CameraEntity } from '../../domain/entities/camera.entity.js';
import type {
  Camera,
  CameraDocument,
} from '../../infrastructure/schemas/camera.schema.js';
import type { CameraDto, CameraMapItemDto } from '../dto/camera.dto.js';

@Injectable()
export class CameraMapper extends BaseMapper<
  CameraEntity,
  CameraDocument,
  CameraDto
> {
  toDto(entity: CameraEntity): CameraDto {
    return {
      id: entity.id,
      type: entity.type,
      name: entity.name,
      ...(entity.description !== undefined
        ? { description: entity.description }
        : {}),
      lat: entity.lat,
      lng: entity.lng,
      heading: entity.heading,
      fovDeg: entity.fovDeg,
      rangeM: entity.rangeM,
      status: entity.status,
      ...(entity.streamPaths !== undefined
        ? { streamPaths: entity.streamPaths }
        : {}),
      clockOffsetMs: entity.clockOffsetMs,
      ...(entity.clockSyncedAt
        ? { clockSyncedAt: entity.clockSyncedAt.toISOString() }
        : {}),
      ...(entity.clockOffsetSource !== undefined
        ? { clockOffsetSource: entity.clockOffsetSource }
        : {}),
      ...(entity.deviceId !== undefined ? { deviceId: entity.deviceId } : {}),
      ...(entity.lastHeartbeatAt
        ? { lastHeartbeatAt: entity.lastHeartbeatAt.toISOString() }
        : {}),
      ...(entity.createdAt
        ? { createdAt: entity.createdAt.toISOString() }
        : {}),
      ...(entity.updatedAt
        ? { updatedAt: entity.updatedAt.toISOString() }
        : {}),
    };
  }

  toMapItemDto(entity: CameraEntity): CameraMapItemDto {
    return {
      id: entity.id,
      type: entity.type,
      name: entity.name,
      lat: entity.lat,
      lng: entity.lng,
      heading: entity.heading,
      fovDeg: entity.fovDeg,
      rangeM: entity.rangeM,
      status: entity.status,
    };
  }

  toDomain(doc: CameraDocument | (Camera & { _id: unknown })): CameraEntity {
    return this.fromPersistence(doc);
  }

  toPersistence(entity: Partial<CameraEntity>): Record<string, unknown> {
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
    if (entity.streamPaths !== undefined) out.streamPaths = entity.streamPaths;
    if (entity.clockOffsetMs !== undefined) {
      out.clockOffsetMs = entity.clockOffsetMs;
    }
    if (entity.clockSamples !== undefined) {
      out.clockSamples = entity.clockSamples;
    }
    if (entity.clockSyncedAt !== undefined) {
      out.clockSyncedAt = entity.clockSyncedAt;
    }
    if (entity.clockOffsetSource !== undefined) {
      out.clockOffsetSource = entity.clockOffsetSource;
    }
    if (entity.status !== undefined) out.status = entity.status;
    if (entity.lastHeartbeatAt !== undefined) {
      out.lastHeartbeatAt = entity.lastHeartbeatAt;
    }
    if (entity.createdBy !== undefined) out.createdBy = entity.createdBy;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }

  fromPersistence(
    doc: CameraDocument | (Camera & { _id: unknown }),
  ): CameraEntity {
    const coords = doc.location?.coordinates ?? [0, 0];
    return new CameraEntity({
      id: String(doc._id),
      type: doc.type,
      name: doc.name,
      description: doc.description,
      lng: coords[0],
      lat: coords[1],
      heading: doc.heading,
      fovDeg: doc.fovDeg,
      rangeM: doc.rangeM,
      rtspUrlEncrypted: doc.rtspUrlEncrypted,
      deviceId: doc.deviceId,
      streamPaths: doc.streamPaths,
      clockOffsetMs: doc.clockOffsetMs ?? 0,
      clockSamples: doc.clockSamples,
      clockSyncedAt: doc.clockSyncedAt,
      clockOffsetSource: doc.clockOffsetSource ?? 'auto',
      status: doc.status,
      lastHeartbeatAt: doc.lastHeartbeatAt,
      createdBy: doc.createdBy,
      deletedAt: doc.deletedAt ?? null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }
}
