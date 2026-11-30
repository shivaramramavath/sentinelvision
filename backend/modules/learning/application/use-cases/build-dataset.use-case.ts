import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type {
  IDatasetBuilder,
  TrainingDatasetDto,
} from '../../domain/interfaces/learning-policies.interface.js';
import { DATASET_BUILDER } from '../../learning.tokens.js';

export interface BuildDatasetInput {
  minPairs?: number;
  retentionDays?: number;
  actorId: string;
}

@Injectable()
export class BuildDatasetUseCase extends BaseUseCase<
  BuildDatasetInput,
  TrainingDatasetDto
> {
  protected readonly useCaseName = 'BuildDatasetUseCase';

  constructor(
    @Inject(DATASET_BUILDER) private readonly builder: IDatasetBuilder,
  ) {
    super();
  }

  protected async run(input: BuildDatasetInput): Promise<TrainingDatasetDto> {
    return this.builder.build({
      minPairs: input.minPairs ?? 10,
      retentionDays: input.retentionDays,
      actorId: input.actorId,
    });
  }
}
