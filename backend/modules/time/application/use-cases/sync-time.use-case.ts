import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';

export interface SyncTimeCommand {
  t0?: number;
}

export interface SyncTimeResult {
  t1: number;
  t2: number;
}

@Injectable()
export class SyncTimeUseCase extends BaseUseCase<
  SyncTimeCommand,
  SyncTimeResult
> {
  protected readonly useCaseName = SyncTimeUseCase.name;

  constructor() {
    super();
  }

  protected async run(_command: SyncTimeCommand): Promise<SyncTimeResult> {
    const t1 = Date.now();
    const t2 = Date.now();
    return { t1, t2 };
  }
}
