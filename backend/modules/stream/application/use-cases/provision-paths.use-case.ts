import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { ConsentService } from '../../../consent/application/services/consent.service.js';
import type {
  IStreamServer,
  StreamPaths,
} from '../../domain/interfaces/stream-server.interface.js';
import { STREAM_SERVER } from '../../stream.tokens.js';

export interface ProvisionPathsCommand {
  cameraId: string;
  record?: boolean;
}

@Injectable()
export class ProvisionPathsUseCase extends BaseUseCase<
  ProvisionPathsCommand,
  StreamPaths
> {
  protected readonly useCaseName = ProvisionPathsUseCase.name;

  constructor(
    @Inject(STREAM_SERVER)
    private readonly streamServer: IStreamServer,
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    private readonly consentService: ConsentService,
  ) {
    super();
  }

  protected async run(command: ProvisionPathsCommand): Promise<StreamPaths> {
    const camera = await this.cameraRepo.findById(command.cameraId);
    if (!camera || camera.deletedAt) {
      throw new Error(`Camera ${command.cameraId} not found for provisioning`);
    }

    const aiEnabled = await this.consentService.isCameraAiEligible(camera.id);

    const paths = await this.streamServer.ensureCameraPaths({
      id: camera.id,
      type: camera.type,
      encryptedSourceUrl: camera.rtspUrlEncrypted,
      record: command.record ?? false,
      aiEnabled,
    });

    await this.cameraRepo.update(camera.id, { streamPaths: paths });
    return paths;
  }
}
