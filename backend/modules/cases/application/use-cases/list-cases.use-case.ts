import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ListCasesQuery } from '../../domain/interfaces/case-repository.interface.js';
import type { PaginatedCasesDto } from '../dto/case.dto.js';
import { CasesService } from '../services/cases.service.js';

export interface ListCasesCommand {
  query: ListCasesQuery;
  includeReporter: boolean;
}

@Injectable()
export class ListCasesUseCase extends BaseUseCase<
  ListCasesCommand,
  PaginatedCasesDto
> {
  protected readonly useCaseName = ListCasesUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(command: ListCasesCommand): Promise<PaginatedCasesDto> {
    return this.casesService.list(command.query, command.includeReporter);
  }
}
