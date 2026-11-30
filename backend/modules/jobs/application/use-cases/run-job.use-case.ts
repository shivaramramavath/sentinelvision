import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { JobResult } from '../../domain/interfaces/scheduled-job.interface.js';
import { JobRegistryService } from '../services/job-registry.service.js';

export interface RunJobInput {
  name: string;
  actorId: string;
}

@Injectable()
export class RunJobUseCase extends BaseUseCase<RunJobInput, JobResult> {
  protected readonly useCaseName = 'RunJobUseCase';

  constructor(private readonly registry: JobRegistryService) {
    super();
  }

  protected async run(input: RunJobInput): Promise<JobResult> {
    return this.registry.runJob(input.name, {
      triggeredBy: input.actorId,
      manual: true,
    });
  }
}
