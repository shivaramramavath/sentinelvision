import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CaseDto } from '../dto/case.dto.js';
import {
  CasesService,
  type UpdateCaseInput,
} from '../services/cases.service.js';

@Injectable()
export class UpdateCaseUseCase extends BaseUseCase<UpdateCaseInput, CaseDto> {
  protected readonly useCaseName = UpdateCaseUseCase.name;

  constructor(private readonly casesService: CasesService) {
    super();
  }

  protected async run(input: UpdateCaseInput): Promise<CaseDto> {
    return this.casesService.update(input);
  }
}
