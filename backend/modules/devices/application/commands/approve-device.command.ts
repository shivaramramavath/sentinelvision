import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CamerasService } from '../../../cameras/application/services/cameras.service.js';
import { CameraType } from '../../../cameras/domain/enums/camera.enums.js';
import { DEVICE_REPOSITORY } from '../../devices.tokens.js';
import type { CameraDeviceEntity } from '../../domain/entities/camera-device.entity.js';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';
import {
  DEVICE_EVENTS,
  DeviceApproved,
} from '../../domain/events/device.events.js';
import type { IDeviceRepository } from '../../domain/interfaces/camera-device-repository.interface.js';
import { CameraDeviceMapper } from '../mappers/camera-device.mapper.js';
import { BaseDeviceCommand } from './base-device.command.js';

@Injectable()
export class ApproveDeviceCommand extends BaseDeviceCommand {
  constructor(
    @Inject(DEVICE_REPOSITORY) repo: IDeviceRepository,
    mapper: CameraDeviceMapper,
    @Inject(AUDIT_WRITER) auditWriter: IAuditWriter,
    private readonly camerasService: CamerasService,
    private readonly events: EventEmitter2,
  ) {
    super(repo, mapper, auditWriter);
  }

  protected allowedFrom(): ApprovalStatus[] {
    return [ApprovalStatus.Pending];
  }

  protected auditType(): AuditEventType {
    return AuditEventType.DeviceApproved;
  }

  protected async apply(
    actor: AccessClaims,
    device: CameraDeviceEntity,
  ): Promise<CameraDeviceEntity> {
    const camera = await this.camerasService.create({
      type: CameraType.Mobile,
      name: `${device.name} (${device.id.slice(-4)})`,
      lat: 0,
      lng: 0,
      heading: 0,
      fovDeg: 75,
      rangeM: 25,
      deviceId: device.id,
      createdBy: actor.sub,
    });

    const updated = await this.repo.update(device.id, {
      approvalStatus: ApprovalStatus.Approved,
      approvedBy: actor.sub,
      approvedAt: new Date(),
      cameraId: camera.id,
    });

    this.events.emit(
      DEVICE_EVENTS.Approved,
      new DeviceApproved(device.id, device.ownerId, actor.sub, camera.id),
    );
    return updated!;
  }
}
