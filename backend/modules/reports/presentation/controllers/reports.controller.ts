import { Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import type { ReportDto } from '../../application/mappers/report.mapper.js';
import { GetReportUseCase } from '../../application/use-cases/get-report.use-case.js';
import { RequestReportUseCase } from '../../application/use-cases/request-report.use-case.js';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly requestReport: RequestReportUseCase,
    private readonly getReport: GetReportUseCase,
  ) {}

  @Post('case/:id')
  @Permissions(Permission.ReportsCreate)
  @ApiOkResponse({ description: 'Queue PDF case report generation' })
  async create(
    @Param('id') caseId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<ReportDto> {
    return this.requestReport.execute({ caseId, actorId: user.sub });
  }

  @Get(':id')
  @Permissions(Permission.EvidenceRead)
  @ApiOkResponse({ description: 'Get report status and signed download URL' })
  async get(@Param('id') id: string): Promise<ReportDto> {
    return this.getReport.execute(id);
  }
}
