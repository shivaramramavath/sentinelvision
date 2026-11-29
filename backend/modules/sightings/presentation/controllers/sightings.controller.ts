import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import type { SightingDto } from '../../application/mappers/sighting.mapper.js';
import {
  GetSightingImageUrlUseCase,
  type SightingImageSignedUrlDto,
} from '../../application/use-cases/get-sighting-image-url.use-case.js';
import { GetSightingUseCase } from '../../application/use-cases/get-sighting.use-case.js';
import { ListSightingsUseCase } from '../../application/use-cases/list-sightings.use-case.js';

@ApiTags('sightings')
@ApiBearerAuth()
@Controller()
export class SightingsController {
  constructor(
    private readonly listSightings: ListSightingsUseCase,
    private readonly getSighting: GetSightingUseCase,
    private readonly getImageUrl: GetSightingImageUrlUseCase,
  ) {}

  @Get('cases/:id/sightings')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({ description: 'List merged sightings for a case' })
  async listByCase(@Param('id') caseId: string): Promise<SightingDto[]> {
    return this.listSightings.execute(caseId);
  }

  @Get('sightings/:id')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({ description: 'Get sighting details and images' })
  async get(@Param('id') id: string): Promise<SightingDto> {
    return this.getSighting.execute(id);
  }

  @Get('sightings/:id/images/:imageId/signed-url')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({
    description: 'Get audited 300s signed URL for sighting image',
  })
  async signedUrl(
    @Param('id') sightingId: string,
    @Param('imageId') imageId: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<SightingImageSignedUrlDto> {
    return this.getImageUrl.execute({
      sightingId,
      imageId,
      actorId: user.sub,
    });
  }
}
