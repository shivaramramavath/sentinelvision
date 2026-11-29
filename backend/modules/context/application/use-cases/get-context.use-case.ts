import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ContextSnapshotDto } from '../dto/context-snapshot.dto.js';
import { ContextService } from '../services/context.service.js';

@Injectable()
export class GetContextUseCase extends BaseUseCase<void, ContextSnapshotDto> {
  protected readonly useCaseName = GetContextUseCase.name;

  constructor(private readonly contextService: ContextService) {
    super();
  }

  protected async run(): Promise<ContextSnapshotDto> {
    return this.contextService.getSnapshot();
  }
}
