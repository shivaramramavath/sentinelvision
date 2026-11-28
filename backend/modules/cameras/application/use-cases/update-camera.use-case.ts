import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraDto } from '../dto/camera.dto.js';
import {
  CamerasService,
  type UpdateCameraInput,
} from '../services/cameras.service.js';

export interface UpdateCameraCommand {
  id: string;
  actorId: string;
  patch: UpdateCameraInput;
}

@Injectable()
export class UpdateCameraUseCase extends BaseUseCase<
  UpdateCameraCommand,
  CameraDto
> {
  protected readonly useCaseName = UpdateCameraUseCase.name;

  constructor(private readonly camerasService: CamerasService) {
    super();
  }

  protected async run(input: UpdateCameraCommand): Promise<CameraDto> {
    return this.camerasService.update(input.id, input.actorId, input.patch);
  }
}
