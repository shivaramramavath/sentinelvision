import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraConsentStatusDto } from '../dto/consent.dto.js';
import { ConsentService } from '../services/consent.service.js';

export interface RevokeConsentCommand {
  cameraId: string;
  actorId: string;
  reason?: string;
}

@Injectable()
export class RevokeConsentUseCase extends BaseUseCase<
  RevokeConsentCommand,
  CameraConsentStatusDto
> {
  protected readonly useCaseName = RevokeConsentUseCase.name;

  constructor(private readonly consentService: ConsentService) {
    super();
  }

  protected async run(
    command: RevokeConsentCommand,
  ): Promise<CameraConsentStatusDto> {
    return this.consentService.revoke(
      command.cameraId,
      command.actorId,
      command.reason,
    );
  }
}
