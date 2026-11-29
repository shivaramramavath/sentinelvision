import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import {
  type EvidenceSignedUrlDto,
  GetEvidenceUrlUseCase,
} from '../../application/use-cases/get-evidence-url.use-case.js';

@ApiTags('evidence')
@ApiBearerAuth()
@Controller('evidence')
export class EvidenceController {
  constructor(private readonly getEvidenceUrl: GetEvidenceUrlUseCase) {}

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
