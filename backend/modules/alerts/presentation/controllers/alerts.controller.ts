import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { clampPageLimit } from '../../../../libs/common/pagination/cursor.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { AlertQueryDto } from '../../application/dto/alert-query.dto.js';
import type { AlertDto } from '../../application/mappers/notification.mapper.js';
import {
  ListAlertsUseCase,
  type ListAlertsResult,
} from '../../application/use-cases/list-alerts.use-case.js';
import { MarkAlertReadUseCase } from '../../application/use-cases/mark-alert-read.use-case.js';
import { MarkAllAlertsReadUseCase } from '../../application/use-cases/mark-all-alerts-read.use-case.js';

@ApiTags('alerts')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(
    private readonly listAlerts: ListAlertsUseCase,
    private readonly markRead: MarkAlertReadUseCase,
    private readonly markAllRead: MarkAllAlertsReadUseCase,
  ) {}

  @Get()
  @Permissions(Permission.AlertsRead)
  @ApiOkResponse({
    description: 'List alerts for current user with unread count',
  })
  async list(
    @CurrentUser() user: AccessClaims,
    @Query() query: AlertQueryDto,
  ): Promise<ListAlertsResult> {
    return this.listAlerts.execute({
      userId: user.sub,
      unreadOnly: query.unreadOnly,
      cursor: query.cursor,
      limit: clampPageLimit(query.limit),
    });
  }

  @Patch('read-all')
  @Permissions(Permission.AlertsRead)
  @ApiOkResponse({ description: 'Mark all alerts read for current user' })
  async readAll(
    @CurrentUser() user: AccessClaims,
  ): Promise<{ updated: number }> {
    return this.markAllRead.execute(user.sub);
  }

  @Patch(':id/read')
  @Permissions(Permission.AlertsRead)
  @ApiOkResponse({ description: 'Mark single alert read for current user' })
  async readOne(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<AlertDto> {
    return this.markRead.execute({ id, userId: user.sub });
  }
}
