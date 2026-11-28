import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { SESSION_STORE } from '../../../auth/auth.tokens.js';
import type { ISessionStore } from '../../../auth/domain/interfaces/session-store.interface.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { DEVICE_REPOSITORY } from '../../devices.tokens.js';
import type { CameraDeviceEntity } from '../../domain/entities/camera-device.entity.js';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';
import {
  DEVICE_EVENTS,
  DeviceRevoked,
} from '../../domain/events/device.events.js';
import type { IDeviceRepository } from '../../domain/interfaces/camera-device-repository.interface.js';
import { CameraDeviceMapper } from '../mappers/camera-device.mapper.js';
import { BaseDeviceCommand } from './base-device.command.js';

@Injectable()
export class RevokeDeviceCommand extends BaseDeviceCommand {
  constructor(
    @Inject(DEVICE_REPOSITORY) repo: IDeviceRepository,
    mapper: CameraDeviceMapper,
    @Inject(AUDIT_WRITER) auditWriter: IAuditWriter,
    @Inject(SESSION_STORE) private readonly sessionStore: ISessionStore,
    private readonly events: EventEmitter2,
  ) {
    super(repo, mapper, auditWriter);
  }

  protected allowedFrom(): ApprovalStatus[] {
    return [ApprovalStatus.Pending, ApprovalStatus.Approved];
  }

  protected auditType(): AuditEventType {
    return AuditEventType.DeviceRevoked;
  }

  protected async apply(
    actor: AccessClaims,
    device: CameraDeviceEntity,
  ): Promise<CameraDeviceEntity> {
    const updated = await this.repo.update(device.id, {
      approvalStatus: ApprovalStatus.Revoked,
    });
    await this.sessionStore.revokeAll(device.ownerId);
    this.events.emit(
      DEVICE_EVENTS.Revoked,
      new DeviceRevoked(device.id, device.ownerId, actor.sub),
    );
    return updated!;
  }
}
