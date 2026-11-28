import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import { CameraType } from '../../domain/enums/camera.enums.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import type { HeartbeatMeta } from '../../domain/interfaces/heartbeat.interface.js';
import { HeartbeatService } from '../services/heartbeat.service.js';

export interface RecordHeartbeatCommand {
  cameraId: string;
  actorId: string;
  meta?: HeartbeatMeta;
}

@Injectable()
export class RecordHeartbeatUseCase extends BaseUseCase<
  RecordHeartbeatCommand,
  { ok: true; at: string }
> {
  protected readonly useCaseName = RecordHeartbeatUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    private readonly heartbeatService: HeartbeatService,
  ) {
    super();
  }

  protected async run(
    command: RecordHeartbeatCommand,
  ): Promise<{ ok: true; at: string }> {
    const camera = await this.cameraRepo.findById(command.cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (camera.type !== CameraType.Mobile) {
      throw new AppException(
        'CAMERA_HEARTBEAT_FORBIDDEN',
        'Mobile heartbeat is only accepted for mobile cameras.',
        HttpStatus.FORBIDDEN,
      );
    }

    await this.heartbeatService.record(camera.id, command.meta);
    return { ok: true, at: new Date().toISOString() };
  }
}
