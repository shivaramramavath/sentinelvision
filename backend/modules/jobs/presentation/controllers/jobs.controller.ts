import { Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { ListJobsUseCase } from '../../application/use-cases/list-jobs.use-case.js';
import { RunJobUseCase } from '../../application/use-cases/run-job.use-case.js';
import type {
  JobResult,
  JobStatusDto,
} from '../../domain/interfaces/scheduled-job.interface.js';

@ApiTags('Jobs')
@ApiBearerAuth()
@Controller('admin/jobs')
@Roles(Role.SuperAdmin)
export class JobsController {
  constructor(
    private readonly listJobs: ListJobsUseCase,
    private readonly runJob: RunJobUseCase,
  ) {}

  @Get()
  @Permissions(Permission.AuditRead)
  @ApiOkResponse({ description: 'List scheduled background jobs and status' })
  async list(): Promise<JobStatusDto[]> {
    return this.listJobs.execute(undefined);
  }

  @Post(':name/run')
  @Permissions(Permission.AuditRead)
  @ApiOkResponse({ description: 'Trigger a scheduled job on demand' })
  async run(
    @Param('name') name: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<JobResult> {
    return this.runJob.execute({ name, actorId: user.sub });
  }
}
