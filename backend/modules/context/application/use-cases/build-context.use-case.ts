import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ContextSnapshotDto } from '../dto/context-snapshot.dto.js';
import { ContextService } from '../services/context.service.js';

@Injectable()
export class BuildContextUseCase extends BaseUseCase<void, ContextSnapshotDto> {
  protected readonly useCaseName = BuildContextUseCase.name;

  constructor(private readonly contextService: ContextService) {
    super();
  }

  protected async run(): Promise<ContextSnapshotDto> {
    return this.contextService.rebuildAndCache();
  }
}
