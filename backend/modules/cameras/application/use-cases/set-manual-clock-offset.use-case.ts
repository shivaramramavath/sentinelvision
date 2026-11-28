import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraDto } from '../dto/camera.dto.js';
import { ClockOffsetService } from '../services/clock-offset.service.js';

export interface SetManualClockOffsetCommand {
  cameraId: string;
  actorId: string;
  offsetMs: number;
  reason: string;
}

@Injectable()
export class SetManualClockOffsetUseCase extends BaseUseCase<
  SetManualClockOffsetCommand,
  CameraDto
> {
  protected readonly useCaseName = SetManualClockOffsetUseCase.name;

  constructor(private readonly clockOffsetService: ClockOffsetService) {
    super();
  }

  protected async run(
    command: SetManualClockOffsetCommand,
  ): Promise<CameraDto> {
    return this.clockOffsetService.setManualOffset(
      command.cameraId,
      command.actorId,
      command.offsetMs,
      command.reason,
    );
  }
}
