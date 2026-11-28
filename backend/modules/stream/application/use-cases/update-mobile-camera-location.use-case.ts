import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { CameraDto } from '../../../cameras/application/dto/camera.dto.js';
import { CamerasService } from '../../../cameras/application/services/cameras.service.js';
import { CameraType } from '../../../cameras/domain/enums/camera.enums.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { DEVICE_REPOSITORY } from '../../../devices/devices.tokens.js';
import { ApprovalStatus } from '../../../devices/domain/enums/approval-status.enum.js';
import type { IDeviceRepository } from '../../../devices/domain/interfaces/camera-device-repository.interface.js';

export interface UpdateMobileCameraLocationCommand {
  cameraId: string;
  userId: string;
  lat: number;
  lng: number;
}

@Injectable()
export class UpdateMobileCameraLocationUseCase extends BaseUseCase<
  UpdateMobileCameraLocationCommand,
  CameraDto
> {
  protected readonly useCaseName = UpdateMobileCameraLocationUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepo: IDeviceRepository,
    private readonly camerasService: CamerasService,
  ) {
    super();
  }

  protected async run(
    command: UpdateMobileCameraLocationCommand,
  ): Promise<CameraDto> {
    const camera = await this.cameraRepo.findById(command.cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        `Camera ${command.cameraId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (camera.type !== CameraType.Mobile || !camera.deviceId) {
      throw new AppException(
        'CAMERA_NOT_MOBILE',
        'Location updates via this endpoint are restricted to mobile cameras',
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
        'Only the owner of an approved mobile camera may update its location',
        HttpStatus.FORBIDDEN,
      );
    }

    return this.camerasService.update(camera.id, command.userId, {
      lat: command.lat,
      lng: command.lng,
    });
  }
}
