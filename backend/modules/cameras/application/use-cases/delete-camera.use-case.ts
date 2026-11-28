import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CamerasService } from '../services/cameras.service.js';

export interface DeleteCameraCommand {
  id: string;
  actorId: string;
}

@Injectable()
export class DeleteCameraUseCase extends BaseUseCase<
  DeleteCameraCommand,
  { message: string }
> {
  protected readonly useCaseName = DeleteCameraUseCase.name;

  constructor(private readonly camerasService: CamerasService) {
    super();
  }

  protected async run(
    input: DeleteCameraCommand,
  ): Promise<{ message: string }> {
    await this.camerasService.softDelete(input.id, input.actorId);
    return { message: 'Camera deleted.' };
  }
}
