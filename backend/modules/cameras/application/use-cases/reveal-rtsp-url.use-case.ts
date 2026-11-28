import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { RevealRtspResponseDto } from '../dto/camera.dto.js';
import { CamerasService } from '../services/cameras.service.js';

export interface RevealRtspCommand {
  id: string;
  actorId: string;
}

@Injectable()
export class RevealRtspUrlUseCase extends BaseUseCase<
  RevealRtspCommand,
  RevealRtspResponseDto
> {
  protected readonly useCaseName = RevealRtspUrlUseCase.name;

  constructor(private readonly camerasService: CamerasService) {
    super();
  }

  protected async run(
    input: RevealRtspCommand,
  ): Promise<RevealRtspResponseDto> {
    const rtspUrl = await this.camerasService.revealRtsp(
      input.id,
      input.actorId,
    );
    return { cameraId: input.id, rtspUrl };
  }
}
