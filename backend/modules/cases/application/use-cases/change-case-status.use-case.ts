import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseStatus } from '../../domain/enums/case.enums.js';
import type { CaseDto } from '../dto/case.dto.js';
import { CasesService } from '../services/cases.service.js';

export interface ChangeCaseStatusCommand {
  id: string;
  actorId: string;
  to: CaseStatus;
  reason: string;
}

@Injectable()
export class ChangeCaseStatusUseCase extends BaseUseCase<
  ChangeCaseStatusCommand,
  CaseDto
> {
  protected readonly useCaseName = ChangeCaseStatusUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(command: ChangeCaseStatusCommand): Promise<CaseDto> {
    return this.casesService.changeStatus(
      command.id,
      command.actorId,
      command.to,
      command.reason,
    );
  }
}
