import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { UsersService } from '../../../users/application/services/users.service.js';
import { DEVICE_REPOSITORY } from '../../devices.tokens.js';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';
import {
  DEVICE_EVENTS,
  DevicePending,
} from '../../domain/events/device.events.js';
import type { IDeviceRepository } from '../../domain/interfaces/camera-device-repository.interface.js';
import type { DeviceDto } from '../dto/device.dto.js';
import { CameraDeviceMapper } from '../mappers/camera-device.mapper.js';

@Injectable()
export class DevicesService extends BaseService {
  protected readonly serviceName = DevicesService.name;

  constructor(
    @Inject(DEVICE_REPOSITORY) private readonly repo: IDeviceRepository,
    private readonly mapper: CameraDeviceMapper,
    private readonly usersService: UsersService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  async registerDevice(input: {
    ownerId: string;
    name: string;
    fingerprint: string;
    userAgent: string;
  }): Promise<DeviceDto> {
    const existing = await this.repo.findActiveByOwner(input.ownerId);
    if (existing) {
      throw new AppException(
        'DEVICE_ALREADY_ACTIVE',
        'Operator already has an active or pending device.',
        HttpStatus.CONFLICT,
      );
    }

    const created = await this.repo.create({
      ownerId: input.ownerId,
      name: input.name.trim(),
      fingerprint: input.fingerprint,
      userAgent: input.userAgent,
      approvalStatus: ApprovalStatus.Pending,
    });

    await this.auditWriter.record({
      type: AuditEventType.DevicePending,
      actorId: input.ownerId,
      subjectType: 'device',
      subjectId: created.id,
      payload: { name: created.name },
    });

    this.events.emit(
      DEVICE_EVENTS.Pending,
      new DevicePending(created.id, input.ownerId),
    );
    return this.mapper.toDto(created);
  }

  async getMyDevice(ownerId: string): Promise<DeviceDto | null> {
    const device = await this.repo.findLatestByOwner(ownerId);
    return device ? this.mapper.toDto(device) : null;
  }

  async listDevices(status?: ApprovalStatus): Promise<DeviceDto[]> {
    const devices = await this.repo.listByStatus(status);
    const ownerIds = [...new Set(devices.map((d) => d.ownerId))];
    const ownerNames = new Map<string, string>();
    await Promise.all(
      ownerIds.map(async (id) => {
        const u = await this.usersService.findById(id);
        if (u) ownerNames.set(id, u.name);
      }),
    );
    return devices.map((d) => this.mapper.toDto(d, ownerNames.get(d.ownerId)));
  }
}
