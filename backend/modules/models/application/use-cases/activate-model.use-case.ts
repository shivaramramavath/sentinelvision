import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ModelVersionDto } from '../dto/model-version.dto.js';
import { ModelsService } from '../services/models.service.js';

export interface ActivateModelInput {
  name: string;
  version: string;
  actorId: string;
}

@Injectable()
export class ActivateModelUseCase extends BaseUseCase<
  ActivateModelInput,
  { model: ModelVersionDto; vectorRebuildRequired: boolean }
> {
  protected readonly useCaseName = ActivateModelUseCase.name;

  constructor(private readonly modelsService: ModelsService) {
    super();
  }

  protected async run(input: ActivateModelInput) {
    return this.modelsService.activate(
      input.name,
      input.version,
      input.actorId,
    );
  }
}
