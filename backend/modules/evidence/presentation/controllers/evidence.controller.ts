import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import {
  EvidenceVerifyService,
  type VerifyEvidenceResult,
} from '../../application/services/evidence-verify.service.js';
import {
  type EvidenceSignedUrlDto,
  GetEvidenceUrlUseCase,
} from '../../application/use-cases/get-evidence-url.use-case.js';

@ApiTags('evidence')
@ApiBearerAuth()
@Controller('evidence')
export class EvidenceController {
  constructor(
    private readonly getEvidenceUrl: GetEvidenceUrlUseCase,
    private readonly evidenceVerify: EvidenceVerifyService,
  ) {}

  @Get()
  @Permissions(Permission.EvidenceRead)
  @ApiOkResponse({ description: 'List evidence assets with filters' })
  async list(
    @Query('caseId') caseId?: string,
    @Query('cameraId') cameraId?: string,
    @Query('kind') kind?: string,
  ) {
    return this.evidenceVerify.list({ caseId, cameraId, kind });
  }

  @Post(':id/verify')
  @Permissions(Permission.EvidenceVerify)
  @ApiOkResponse({
    description: 'Download stored asset, recompute SHA-256, and compare hashes',
  })
  async verify(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<VerifyEvidenceResult> {
    return this.evidenceVerify.verify(id, user.sub);
  }

  @Get(':id/signed-url')
  @Permissions(Permission.EvidenceRead)
  @ApiOkResponse({
    description: 'Returns a 300s signed URL for an evidence asset',
  })
  async signedUrl(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<EvidenceSignedUrlDto> {
    return this.getEvidenceUrl.execute({
      evidenceId: id,
      actorId: user.sub,
    });
  }
}
