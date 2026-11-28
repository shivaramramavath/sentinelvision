import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseDto } from '../dto/case.dto.js';
import { CasesService } from '../services/cases.service.js';

export interface ReopenCaseCommand {
  id: string;
  actorId: string;
  reason: string;
}

@Injectable()
export class ReopenCaseUseCase extends BaseUseCase<ReopenCaseCommand, CaseDto> {
  protected readonly useCaseName = ReopenCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(command: ReopenCaseCommand): Promise<CaseDto> {
    return this.casesService.reopen(
      command.id,
      command.actorId,
      command.reason,
    );
  }
}
