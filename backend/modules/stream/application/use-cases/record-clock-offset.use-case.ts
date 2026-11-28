import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { CameraDto } from '../../../cameras/application/dto/camera.dto.js';
import { ClockOffsetService } from '../../../cameras/application/services/clock-offset.service.js';
import { CameraType } from '../../../cameras/domain/enums/camera.enums.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { DEVICE_REPOSITORY } from '../../../devices/devices.tokens.js';
import { ApprovalStatus } from '../../../devices/domain/enums/approval-status.enum.js';
import type { IDeviceRepository } from '../../../devices/domain/interfaces/camera-device-repository.interface.js';

export interface RecordClockOffsetCommand {
  cameraId: string;
  userId: string;
  theta: number;
  rtt: number;
}

@Injectable()
export class RecordClockOffsetUseCase extends BaseUseCase<
  RecordClockOffsetCommand,
  CameraDto
> {
  protected readonly useCaseName = RecordClockOffsetUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepo: IDeviceRepository,
    private readonly clockOffsetService: ClockOffsetService,
  ) {
    super();
  }

  protected async run(command: RecordClockOffsetCommand): Promise<CameraDto> {
    const camera = await this.cameraRepo.findById(command.cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (camera.type !== CameraType.Mobile || !camera.deviceId) {
      throw new AppException(
        'CAMERA_NOT_MOBILE',
        'Auto clock sync is restricted to mobile cameras.',
        HttpStatus.FORBIDDEN,
      );
    }

    const device = await this.deviceRepo.findById(camera.deviceId);
    if (
      !device ||
      device.deletedAt ||
      device.ownerId !== command.userId ||
      device.approvalStatus !== ApprovalStatus.Approved
    ) {
      throw new AppException(
        'CAMERA_FORBIDDEN',
        'Only the owner of an approved mobile camera may record clock samples.',
        HttpStatus.FORBIDDEN,
      );
    }

    return this.clockOffsetService.applyAutoSample(
      camera.id,
      command.theta,
      command.rtt,
    );
  }
}
