import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { CameraEntity } from '../../domain/entities/camera.entity.js';
import type {
  CameraDocument,
  Camera,
} from '../../infrastructure/schemas/camera.schema.js';
import type { CameraDto, CameraMapItemDto } from '../dto/camera.dto.js';

@Injectable()
export class CameraMapper extends BaseMapper<CameraEntity, CameraDto> {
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
      clockOffsetMs: entity.clockOffsetMs,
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
      clockOffsetMs: doc.clockOffsetMs ?? 0,
      status: doc.status,
      lastHeartbeatAt: doc.lastHeartbeatAt,
      createdBy: doc.createdBy,
      deletedAt: doc.deletedAt ?? null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }
}
