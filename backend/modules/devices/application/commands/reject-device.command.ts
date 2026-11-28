import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { DEVICE_REPOSITORY } from '../../devices.tokens.js';
import type { CameraDeviceEntity } from '../../domain/entities/camera-device.entity.js';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';
import {
  DEVICE_EVENTS,
  DeviceRejected,
} from '../../domain/events/device.events.js';
import type { IDeviceRepository } from '../../domain/interfaces/camera-device-repository.interface.js';
import { CameraDeviceMapper } from '../mappers/camera-device.mapper.js';
import { BaseDeviceCommand } from './base-device.command.js';

@Injectable()
export class RejectDeviceCommand extends BaseDeviceCommand {
  constructor(
    @Inject(DEVICE_REPOSITORY) repo: IDeviceRepository,
    mapper: CameraDeviceMapper,
    @Inject(AUDIT_WRITER) auditWriter: IAuditWriter,
    private readonly events: EventEmitter2,
  ) {
    super(repo, mapper, auditWriter);
  }

  protected allowedFrom(): ApprovalStatus[] {
    return [ApprovalStatus.Pending];
  }

  protected auditType(): AuditEventType {
    return AuditEventType.DeviceRejected;
  }

  protected async apply(
    actor: AccessClaims,
    device: CameraDeviceEntity,
  ): Promise<CameraDeviceEntity> {
    const updated = await this.repo.update(device.id, {
      approvalStatus: ApprovalStatus.Rejected,
    });
    this.events.emit(
      DEVICE_EVENTS.Rejected,
      new DeviceRejected(device.id, device.ownerId, actor.sub),
    );
    return updated!;
  }
}
