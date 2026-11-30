import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { JobStatusDto } from '../../domain/interfaces/scheduled-job.interface.js';
import { JobRegistryService } from '../services/job-registry.service.js';

@Injectable()
export class ListJobsUseCase extends BaseUseCase<void, JobStatusDto[]> {
  protected readonly useCaseName = 'ListJobsUseCase';

  constructor(private readonly registry: JobRegistryService) {
    super();
  }

  protected async run(): Promise<JobStatusDto[]> {
    return this.registry.listStatuses();
  }
}
