import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { BuildDatasetUseCase } from '../../application/use-cases/build-dataset.use-case.js';
import {
  GetLearningSummaryUseCase,
  type LearningSummaryDto,
} from '../../application/use-cases/get-learning-summary.use-case.js';
import { SetAllowTrainingUseCase } from '../../application/use-cases/set-allow-training.use-case.js';
import type { TrainingDatasetDto } from '../../domain/interfaces/learning-policies.interface.js';
import { BuildDatasetDto, SetAllowTrainingDto } from '../dto/learning.dto.js';

@ApiTags('Learning')
@ApiBearerAuth()
@Controller()
export class LearningController {
  constructor(
    private readonly getSummary: GetLearningSummaryUseCase,
    private readonly buildDataset: BuildDatasetUseCase,
    private readonly setAllowTraining: SetAllowTrainingUseCase,
  ) {}

  @Get('admin/learning/summary')
  @Permissions(Permission.LearningManage)
  @ApiOkResponse({ description: 'Learning label counts and dataset versions' })
  async summary(): Promise<LearningSummaryDto> {
    return this.getSummary.execute(undefined);
  }

  @Post('admin/learning/datasets')
  @Permissions(Permission.LearningManage)
  @RequireStepUp()
  @ApiOkResponse({ description: 'Build a versioned gold-only dataset' })
  async build(
    @Body() body: BuildDatasetDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<TrainingDatasetDto> {
    return this.buildDataset.execute({
      minPairs: body.minPairs,
      retentionDays: body.retentionDays,
      actorId: user.sub,
    });
  }

  @Patch('cases/:id/allow-training')
  @Permissions(Permission.LearningManage)
  @RequireStepUp()
  @ApiOkResponse({
    description: 'Grant or withdraw per-case training permission',
  })
  async allowTraining(
    @Param('id') caseId: string,
    @Body() body: SetAllowTrainingDto,
    @CurrentUser() user: AccessClaims,
  ) {
    return this.setAllowTraining.execute({
      caseId,
      allowTraining: body.allowTraining,
      consentRef: body.consentRef,
      actorId: user.sub,
    });
  }
}
