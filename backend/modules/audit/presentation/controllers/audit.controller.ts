import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { clampPageLimit } from '../../../../libs/common/pagination/cursor.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { AuditService } from '../../application/services/audit.service.js';
import { AuditVerifier } from '../../application/services/audit.verifier.js';
import type {
  PaginatedAudit,
  VerifyResult,
} from '../../domain/entities/audit-entry.entity.js';
import { AuditSearchQueryDto, AuditVerifyQueryDto } from '../dto/audit.dto.js';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('admin/audit')
@Roles(Role.SuperAdmin)
@Permissions(Permission.AuditRead)
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly verifier: AuditVerifier,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'Search append-only audit ledger' })
  async search(@Query() query: AuditSearchQueryDto): Promise<PaginatedAudit> {
    return this.auditService.search({
      ...(query.type ? { type: query.type } : {}),
      ...(query.actorId ? { actorId: query.actorId } : {}),
      ...(query.subjectType ? { subjectType: query.subjectType } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.from ? { from: new Date(query.from) } : {}),
      ...(query.to ? { to: new Date(query.to) } : {}),
      limit: clampPageLimit(query.limit),
      ...(query.offset !== undefined ? { offset: query.offset } : {}),
    });
  }

  @Get('verify')
  @ApiOkResponse({ description: 'Verify audit ledger hash-chain integrity' })
  async verify(@Query() query: AuditVerifyQueryDto): Promise<VerifyResult> {
    return this.verifier.verify(query.fromSeq, query.toSeq);
  }
}
