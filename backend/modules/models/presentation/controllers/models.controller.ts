import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { ModelVersionDto } from '../../application/dto/model-version.dto.js';
import {
  ModelMonitoringService,
  type MonitoringSummaryDto,
} from '../../application/services/model-monitoring.service.js';
import { ActivateModelUseCase } from '../../application/use-cases/activate-model.use-case.js';
import { ListModelsUseCase } from '../../application/use-cases/list-models.use-case.js';
import { RollbackModelUseCase } from '../../application/use-cases/rollback-model.use-case.js';

@ApiTags('Models')
@Controller()
export class ModelsController {
  constructor(
    private readonly listModels: ListModelsUseCase,
    private readonly activateModel: ActivateModelUseCase,
    private readonly rollbackModel: RollbackModelUseCase,
    private readonly monitoring: ModelMonitoringService,
  ) {}

  @Get('models')
  @Permissions(Permission.ModelsRead)
  @ApiOkResponse({ type: [ModelVersionDto] })
  async listPublic(): Promise<ModelVersionDto[]> {
    return this.listModels.execute();
  }

  @Get('admin/models')
  @Permissions(Permission.ModelsRead)
  @ApiOkResponse({ type: [ModelVersionDto] })
  async listAdmin(): Promise<ModelVersionDto[]> {
    return this.listModels.execute();
  }

  @Get('admin/models/metrics')
  @Permissions(Permission.ModelsRead)
  @ApiOkResponse({
    description: 'Daily model metrics, PSI/KS drift alerts, and pending tasks',
  })
  async getMetrics(
    @Query('modelVersion') modelVersion?: string,
    @Query('cameraId') cameraId?: string,
  ): Promise<MonitoringSummaryDto> {
    return this.monitoring.getMetrics({ modelVersion, cameraId });
  }

  @Get('admin/training/runs')
  @Permissions(Permission.ModelsRead)
  @ApiOkResponse({
    description: 'List scheduled training runs and gate reports',
  })
  async listTrainingRuns() {
    return this.monitoring.listTrainingRuns();
  }

  @Post('admin/models/:name/:version/activate')
  @Permissions(Permission.LearningManage)
  @RequireStepUp()
  @ApiOkResponse({ description: 'Activate a pending/retired model version' })
  async activate(
    @Param('name') name: string,
    @Param('version') version: string,
    @CurrentUser() user: AccessClaims,
  ) {
    return this.activateModel.execute({ name, version, actorId: user.sub });
  }

  @Post('admin/models/:name/rollback')
  @Permissions(Permission.LearningManage)
  @RequireStepUp()
  @ApiOkResponse({ type: ModelVersionDto })
  async rollback(
    @Param('name') name: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<ModelVersionDto> {
    return this.rollbackModel.execute({ name, actorId: user.sub });
  }
}
