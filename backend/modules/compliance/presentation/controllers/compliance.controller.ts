import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import {
  DataRequestMapper,
  type DataRequestDto,
} from '../../application/mappers/data-request.mapper.js';
import {
  AccessReviewService,
  type AccessReviewReport,
} from '../../application/services/access-review.service.js';
import { CreateDataRequestUseCase } from '../../application/use-cases/create-data-request.use-case.js';
import { SetLegalHoldUseCase } from '../../application/use-cases/set-legal-hold.use-case.js';
import { UpdateDataRequestUseCase } from '../../application/use-cases/update-data-request.use-case.js';
import { DATA_REQUEST_REPOSITORY } from '../../compliance.tokens.js';
import type { DataRequestStatus } from '../../domain/entities/data-request.entity.js';
import type { IDataRequestRepository } from '../../domain/interfaces/data-request-repository.interface.js';

@ApiTags('Compliance')
@ApiBearerAuth()
@Controller()
export class ComplianceController {
  constructor(
    @Inject(DATA_REQUEST_REPOSITORY)
    private readonly repo: IDataRequestRepository,
    private readonly mapper: DataRequestMapper,
    private readonly createReq: CreateDataRequestUseCase,
    private readonly updateReq: UpdateDataRequestUseCase,
    private readonly setLegalHold: SetLegalHoldUseCase,
    private readonly accessReview: AccessReviewService,
  ) {}

  @Get('admin/data-requests')
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.AuditRead)
  @ApiOkResponse({ description: 'List data-subject access/erasure requests' })
  async list(): Promise<DataRequestDto[]> {
    const rows = await this.repo.listRecent(50);
    return rows.map((r) => this.mapper.toDto(r));
  }

  @Post('admin/data-requests')
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.AuditRead)
  @ApiOkResponse({
    description: 'Create a data-subject access/erasure request',
  })
  async create(
    @Body()
    body: { type: 'access' | 'erasure'; subjectRef: string; notes?: string },
    @CurrentUser() user: AccessClaims,
  ): Promise<DataRequestDto> {
    return this.createReq.execute({
      type: body.type,
      subjectRef: body.subjectRef,
      notes: body.notes,
      actorId: user.sub,
    });
  }

  @Patch('admin/data-requests/:id')
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.AuditRead)
  @RequireStepUp()
  @ApiOkResponse({ description: 'Update or complete a data-subject request' })
  async update(
    @Param('id') id: string,
    @Body() body: { status: DataRequestStatus; notes?: string },
    @CurrentUser() user: AccessClaims,
  ): Promise<DataRequestDto> {
    return this.updateReq.execute({
      id,
      status: body.status,
      notes: body.notes,
      actorId: user.sub,
    });
  }

  @Patch('cases/:id/legal-hold')
  @Permissions(Permission.CasesWrite)
  @RequireStepUp()
  @ApiOkResponse({ description: 'Toggle legal hold on a case' })
  async legalHold(
    @Param('id') caseId: string,
    @Body() body: { legalHold: boolean },
    @CurrentUser() user: AccessClaims,
  ) {
    return this.setLegalHold.execute({
      caseId,
      legalHold: body.legalHold,
      actorId: user.sub,
    });
  }

  @Get('admin/compliance/access-review')
  @Roles(Role.SuperAdmin)
  @Permissions(Permission.AuditRead)
  @ApiOkResponse({ description: 'Generate monthly access-review summary' })
  async getAccessReview(): Promise<AccessReviewReport> {
    return this.accessReview.generateMonthlyAccessReview(30);
  }
}
