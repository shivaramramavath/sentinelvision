import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { TrainingPermissionService } from '../services/training-permission.service.js';

export interface SetAllowTrainingInput {
  caseId: string;
  allowTraining: boolean;
  consentRef?: string;
  actorId: string;
}

@Injectable()
export class SetAllowTrainingUseCase extends BaseUseCase<
  SetAllowTrainingInput,
  { caseId: string; allowTraining: boolean; consentRef?: string }
> {
  protected readonly useCaseName = 'SetAllowTrainingUseCase';

  constructor(private readonly permissionService: TrainingPermissionService) {
    super();
  }

  protected async run(input: SetAllowTrainingInput) {
    return this.permissionService.setAllowTraining(input);
  }
}
