import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { CameraDeviceEntity } from '../../domain/entities/camera-device.entity.js';
import type {
  CameraDevice,
  CameraDeviceDocument,
} from '../../infrastructure/schemas/camera-device.schema.js';
import type { DeviceDto } from '../dto/device.dto.js';

@Injectable()
export class CameraDeviceMapper extends BaseMapper<
  CameraDeviceEntity,
  CameraDeviceDocument,
  DeviceDto
> {
  toDto(entity: CameraDeviceEntity, ownerName?: string): DeviceDto {
    return {
      id: entity.id,
      ownerId: entity.ownerId,
      name: entity.name,
      approvalStatus: entity.approvalStatus,
      ...(entity.cameraId !== undefined ? { cameraId: entity.cameraId } : {}),
      ...(ownerName !== undefined ? { ownerName } : {}),
      createdAt: entity.createdAt.toISOString(),
    };
  }

  toDomain(
    doc: CameraDeviceDocument | (CameraDevice & { _id: unknown }),
  ): CameraDeviceEntity {
    return new CameraDeviceEntity({
      id: String(doc._id),
      ownerId: doc.ownerId,
      name: doc.name,
      fingerprint: doc.fingerprint,
      userAgent: doc.userAgent ?? '',
      approvalStatus: doc.approvalStatus,
      approvedBy: doc.approvedBy,
      approvedAt: doc.approvedAt,
      cameraId: doc.cameraId,
      deletedAt: doc.deletedAt ?? null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  toPersistence(entity: Partial<CameraDeviceEntity>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (entity.ownerId !== undefined) out.ownerId = entity.ownerId;
    if (entity.name !== undefined) out.name = entity.name;
    if (entity.fingerprint !== undefined) out.fingerprint = entity.fingerprint;
    if (entity.userAgent !== undefined) out.userAgent = entity.userAgent;
    if (entity.approvalStatus !== undefined) {
      out.approvalStatus = entity.approvalStatus;
    }
    if (entity.approvedBy !== undefined) out.approvedBy = entity.approvedBy;
    if (entity.approvedAt !== undefined) out.approvedAt = entity.approvedAt;
    if (entity.cameraId !== undefined) out.cameraId = entity.cameraId;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }
}
