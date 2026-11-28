import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseDto } from '../dto/case.dto.js';
import { CasesService } from '../services/cases.service.js';

export interface CloseCaseCommand {
  id: string;
  actorId: string;
  reason: string;
}

@Injectable()
export class CloseCaseUseCase extends BaseUseCase<CloseCaseCommand, CaseDto> {
  protected readonly useCaseName = CloseCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(command: CloseCaseCommand): Promise<CaseDto> {
    return this.casesService.close(command.id, command.actorId, command.reason);
  }
}
