import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ModelVersionDto } from '../dto/model-version.dto.js';
import { ModelsService } from '../services/models.service.js';

@Injectable()
export class ListModelsUseCase extends BaseUseCase<
  { name?: string } | void,
  ModelVersionDto[]
> {
  protected readonly useCaseName = ListModelsUseCase.name;

  constructor(private readonly modelsService: ModelsService) {
    super();
  }

  protected async run(
    input: { name?: string } | void,
  ): Promise<ModelVersionDto[]> {
    return this.modelsService.list(input ? input.name : undefined);
  }
}
