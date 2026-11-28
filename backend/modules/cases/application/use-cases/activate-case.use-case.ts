import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseDto } from '../dto/case.dto.js';
import { CasesService } from '../services/cases.service.js';

export interface ActivateCaseCommand {
  id: string;
  actorId: string;
}

@Injectable()
export class ActivateCaseUseCase extends BaseUseCase<
  ActivateCaseCommand,
  CaseDto
> {
  protected readonly useCaseName = ActivateCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(command: ActivateCaseCommand): Promise<CaseDto> {
    return this.casesService.activate(command.id, command.actorId);
  }
}
