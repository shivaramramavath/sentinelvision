import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ThresholdProfileDto } from '../dto/threshold-profile.dto.js';
import { ThresholdsService } from '../services/thresholds.service.js';

@Injectable()
export class GetThresholdsUseCase extends BaseUseCase<
  void,
  ThresholdProfileDto
> {
  protected readonly useCaseName = GetThresholdsUseCase.name;

  constructor(private readonly thresholdsService: ThresholdsService) {
    super();
  }

  protected async run(): Promise<ThresholdProfileDto> {
    return this.thresholdsService.getActiveDefault();
  }
}
