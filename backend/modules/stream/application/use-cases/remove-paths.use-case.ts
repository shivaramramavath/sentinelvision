import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { IStreamServer } from '../../domain/interfaces/stream-server.interface.js';
import { STREAM_SERVER } from '../../stream.tokens.js';

export interface RemovePathsCommand {
  cameraId: string;
}

@Injectable()
export class RemovePathsUseCase extends BaseUseCase<RemovePathsCommand, void> {
  protected readonly useCaseName = RemovePathsUseCase.name;

  constructor(
    @Inject(STREAM_SERVER)
    private readonly streamServer: IStreamServer,
  ) {
    super();
  }

  protected async run(command: RemovePathsCommand): Promise<void> {
    await this.streamServer.removeCameraPaths(command.cameraId);
  }
}
