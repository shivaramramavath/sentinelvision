import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { GetActionQueueUseCase } from '../../application/use-cases/get-action-queue.use-case.js';
import { GetOverviewUseCase } from '../../application/use-cases/get-overview.use-case.js';
import { GetPriorityCasesUseCase } from '../../application/use-cases/get-priority-cases.use-case.js';
import type {
  ActionQueueItemDto,
  OverviewDto,
  PriorityCaseDto,
} from '../../domain/interfaces/overview-provider.interface.js';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller()
export class AnalyticsController {
  constructor(
    private readonly getOverview: GetOverviewUseCase,
    private readonly getPriorityCases: GetPriorityCasesUseCase,
    private readonly getActionQueue: GetActionQueueUseCase,
  ) {}

  @Get('analytics/overview')
  @Permissions(Permission.CasesRead)
  @ApiOkResponse({ description: 'Command Center overview aggregates' })
  async overview(): Promise<OverviewDto> {
    return this.getOverview.execute();
  }

  @Get('cases/priority')
  @Permissions(Permission.CasesRead)
  @ApiOkResponse({ description: 'Top priority active cases' })
  async priorityCases(): Promise<PriorityCaseDto[]> {
    return this.getPriorityCases.execute();
  }

  @Get('actions/queue')
  @Permissions(Permission.CasesRead)
  @ApiOkResponse({ description: 'Grouped action queue items' })
  async actionQueue(): Promise<ActionQueueItemDto[]> {
    return this.getActionQueue.execute();
  }
}
