import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraDto } from '../dto/camera.dto.js';
import {
  CamerasService,
  type CreateCameraInput,
} from '../services/cameras.service.js';

@Injectable()
export class CreateCameraUseCase extends BaseUseCase<
  CreateCameraInput,
  CameraDto
> {
  protected readonly useCaseName = CreateCameraUseCase.name;

  constructor(private readonly camerasService: CamerasService) {
    super();
  }

  protected async run(input: CreateCameraInput): Promise<CameraDto> {
    return this.camerasService.create(input);
  }
}
