import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseDto } from '../dto/case.dto.js';
import { CasesService } from '../services/cases.service.js';

export interface GetCaseQuery {
  id: string;
  actorId: string;
  includeReporter: boolean;
}

@Injectable()
export class GetCaseUseCase extends BaseUseCase<GetCaseQuery, CaseDto> {
  protected readonly useCaseName = GetCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(query: GetCaseQuery): Promise<CaseDto> {
    return this.casesService.getById(
      query.id,
      query.actorId,
      query.includeReporter,
    );
  }
}
