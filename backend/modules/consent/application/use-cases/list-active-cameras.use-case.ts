import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraMapItemDto } from '../../../cameras/application/dto/camera.dto.js';
import { ConsentService } from '../services/consent.service.js';

@Injectable()
export class ListActiveCamerasUseCase extends BaseUseCase<
  void,
  CameraMapItemDto[]
> {
  protected readonly useCaseName = ListActiveCamerasUseCase.name;

  constructor(private readonly consentService: ConsentService) {
    super();
  }

  protected async run(): Promise<CameraMapItemDto[]> {
    return this.consentService.listAiEligibleCameras();
  }
}
