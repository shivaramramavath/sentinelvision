import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CasesService } from '../services/cases.service.js';

export interface DeleteCaseCommand {
  id: string;
  actorId: string;
}

@Injectable()
export class DeleteCaseUseCase extends BaseUseCase<DeleteCaseCommand, void> {
  protected readonly useCaseName = DeleteCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(command: DeleteCaseCommand): Promise<void> {
    await this.casesService.softDelete(command.id, command.actorId);
  }
}
