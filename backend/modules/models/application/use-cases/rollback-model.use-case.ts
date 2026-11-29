import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ModelVersionDto } from '../dto/model-version.dto.js';
import { ModelsService } from '../services/models.service.js';

export interface RollbackModelInput {
  name: string;
  actorId: string;
}

@Injectable()
export class RollbackModelUseCase extends BaseUseCase<
  RollbackModelInput,
  ModelVersionDto
> {
  protected readonly useCaseName = RollbackModelUseCase.name;

  constructor(private readonly modelsService: ModelsService) {
    super();
  }

  protected async run(input: RollbackModelInput): Promise<ModelVersionDto> {
    return this.modelsService.rollback(input.name, input.actorId);
  }
}
