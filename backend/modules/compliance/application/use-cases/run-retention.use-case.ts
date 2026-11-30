import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { PurgeResult } from '../../domain/interfaces/retention-policy.interface.js';
import { RetentionPurgeService } from '../services/retention-purge.service.js';

@Injectable()
export class RunRetentionUseCase extends BaseUseCase<void, PurgeResult[]> {
  protected readonly useCaseName = 'RunRetentionUseCase';

  constructor(private readonly purgeService: RetentionPurgeService) {
    super();
  }

  protected async run(): Promise<PurgeResult[]> {
    return this.purgeService.purgeAll();
  }
}
