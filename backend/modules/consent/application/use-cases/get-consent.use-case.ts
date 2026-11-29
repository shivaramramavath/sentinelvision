import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraConsentStatusDto } from '../dto/consent.dto.js';
import { ConsentService } from '../services/consent.service.js';

@Injectable()
export class GetConsentUseCase extends BaseUseCase<
  string,
  CameraConsentStatusDto
> {
  protected readonly useCaseName = GetConsentUseCase.name;

  constructor(private readonly consentService: ConsentService) {
    super();
  }

  protected async run(cameraId: string): Promise<CameraConsentStatusDto> {
    return this.consentService.getForCamera(cameraId);
  }
}
