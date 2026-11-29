import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { CameraConsentStatusDto } from '../../application/dto/consent.dto.js';
import { CreateConsentUseCase } from '../../application/use-cases/create-consent.use-case.js';
import { GetConsentUseCase } from '../../application/use-cases/get-consent.use-case.js';
import { RevokeConsentUseCase } from '../../application/use-cases/revoke-consent.use-case.js';
import {
  CreateConsentDto,
  RevokeConsentDto,
} from '../dto/consent.request.dto.js';

@ApiTags('Consent')
@ApiBearerAuth()
@Controller('cameras/:id/consent')
export class ConsentController {
  constructor(
    private readonly getConsent: GetConsentUseCase,
    private readonly createConsent: CreateConsentUseCase,
    private readonly revokeConsent: RevokeConsentUseCase,
  ) {}

  @Get()
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CamerasRead)
  @ApiOkResponse({ type: CameraConsentStatusDto })
  async get(@Param('id') cameraId: string): Promise<CameraConsentStatusDto> {
    return this.getConsent.execute(cameraId);
  }

  @Post()
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @RequireStepUp()
  @HttpCode(HttpStatus.CREATED)
  @ApiOkResponse({ type: CameraConsentStatusDto })
  async upsert(
    @Param('id') cameraId: string,
    @Body() dto: CreateConsentDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CameraConsentStatusDto> {
    return this.createConsent.execute({
      cameraId,
      actorId: user.sub,
      authorisationRef: dto.authorisationRef,
      owner: dto.owner,
      legalBasis: dto.legalBasis,
      validFrom: new Date(dto.validFrom),
      validTo: new Date(dto.validTo),
      signageConfirmed: dto.signageConfirmed,
      notes: dto.notes,
    });
  }

  @Patch('revoke')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @RequireStepUp()
  @ApiOkResponse({ type: CameraConsentStatusDto })
  async revoke(
    @Param('id') cameraId: string,
    @Body() dto: RevokeConsentDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CameraConsentStatusDto> {
    return this.revokeConsent.execute({
      cameraId,
      actorId: user.sub,
      reason: dto.reason,
    });
  }
}
