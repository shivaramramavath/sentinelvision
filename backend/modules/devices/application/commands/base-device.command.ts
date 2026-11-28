import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import type { CameraDeviceEntity } from '../../domain/entities/camera-device.entity.js';
import type { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';
import type { IDeviceRepository } from '../../domain/interfaces/camera-device-repository.interface.js';
import type { DeviceCommand } from '../../domain/interfaces/device-command.interface.js';
import type { DeviceDto } from '../dto/device.dto.js';
import type { CameraDeviceMapper } from '../mappers/camera-device.mapper.js';

export abstract class BaseDeviceCommand implements DeviceCommand {
  protected constructor(
    protected readonly repo: IDeviceRepository,
    protected readonly mapper: CameraDeviceMapper,
    protected readonly auditWriter: IAuditWriter,
  ) {}

  protected abstract allowedFrom(): ApprovalStatus[];
  protected abstract auditType(): AuditEventType;
  protected abstract apply(
    actor: AccessClaims,
    device: CameraDeviceEntity,
  ): Promise<CameraDeviceEntity>;

  async execute(actor: AccessClaims, deviceId: string): Promise<DeviceDto> {
    const device = await this.repo.findById(deviceId);
    if (!device) {
      throw new AppException(
        'DEVICE_NOT_FOUND',
        'Device not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (!this.allowedFrom().includes(device.approvalStatus)) {
      throw new AppException(
        'DEVICE_INVALID_STATE',
        `Cannot transition device from "${device.approvalStatus}".`,
        HttpStatus.CONFLICT,
      );
    }

    const updated = await this.apply(actor, device);

    await this.auditWriter.record({
      type: this.auditType(),
      actorId: actor.sub,
      subjectType: 'device',
      subjectId: updated.id,
      payload: {
        ownerId: updated.ownerId,
        approvalStatus: updated.approvalStatus,
        ...(updated.cameraId ? { cameraId: updated.cameraId } : {}),
      },
    });

    return this.mapper.toDto(updated);
  }
}
