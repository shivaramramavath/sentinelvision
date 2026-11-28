import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import type {
  IViewTokenService,
  ViewTokenResult,
} from '../../domain/interfaces/view-token-service.interface.js';
import { VIEW_TOKEN_SERVICE } from '../../stream.tokens.js';

export interface IssueViewTokenCommand {
  userId: string;
  cameraId: string;
}

@Injectable()
export class IssueViewTokenUseCase extends BaseUseCase<
  IssueViewTokenCommand,
  ViewTokenResult
> {
  protected readonly useCaseName = IssueViewTokenUseCase.name;

  constructor(
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(VIEW_TOKEN_SERVICE)
    private readonly viewTokenService: IViewTokenService,
  ) {
    super();
  }

  protected async run(
    command: IssueViewTokenCommand,
  ): Promise<ViewTokenResult> {
    const camera = await this.cameraRepo.findById(command.cameraId);
    if (!camera || camera.deletedAt) {
      throw new NotFoundException(`Camera ${command.cameraId} not found`);
    }

    return this.viewTokenService.issue(command.userId, camera.id);
  }
}
