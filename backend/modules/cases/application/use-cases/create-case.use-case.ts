import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseDto } from '../dto/case.dto.js';
import {
  CasesService,
  type CreateCaseInput,
} from '../services/cases.service.js';

@Injectable()
export class CreateCaseUseCase extends BaseUseCase<CreateCaseInput, CaseDto> {
  protected readonly useCaseName = CreateCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(input: CreateCaseInput): Promise<CaseDto> {
    return this.casesService.create(input);
  }
}
