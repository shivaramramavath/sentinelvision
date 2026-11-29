import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import type { SightingDto } from '../../../sightings/application/mappers/sighting.mapper.js';
import {
  ToggleAutoVerifyDto,
  UpdateVerificationSettingsDto,
} from '../../application/dto/verification.dto.js';
import {
  type VerificationSettingsDto,
  VerificationSettingsMapper,
} from '../../application/mappers/verification-settings.mapper.js';
import {
  GetVerificationStatusUseCase,
  type VerificationStatusDto,
} from '../../application/use-cases/get-verification-status.use-case.js';
import { SampleSpotChecksUseCase } from '../../application/use-cases/sample-spot-checks.use-case.js';
import { UpdateVerificationSettingsUseCase } from '../../application/use-cases/update-verification-settings.use-case.js';
import type { IVerificationSettingsRepository } from '../../domain/interfaces/verification-settings-repository.interface.js';
import { VERIFICATION_SETTINGS_REPOSITORY } from '../../verification.tokens.js';

@ApiTags('verification')
@ApiBearerAuth()
@Controller()
export class VerificationController {
  constructor(
    @Inject(VERIFICATION_SETTINGS_REPOSITORY)
    private readonly settingsRepo: IVerificationSettingsRepository,
    private readonly mapper: VerificationSettingsMapper,
    private readonly updateSettings: UpdateVerificationSettingsUseCase,
    private readonly getStatus: GetVerificationStatusUseCase,
    private readonly sampleSpotChecks: SampleSpotChecksUseCase,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
    @Optional()
    @Inject(CASE_REPOSITORY)
    private readonly caseRepo?: ICaseRepository,
    @Optional()
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo?: ICameraRepository,
  ) {}

  @Get('admin/verification/settings')
  @Permissions(Permission.VerificationManage)
  @ApiOkResponse({ description: 'Get global verification settings' })
  async getSettings(): Promise<VerificationSettingsDto> {
    const entity = await this.settingsRepo.getSingleton();
    return this.mapper.toDto(entity);
  }

  @Patch('admin/verification/settings')
  @Permissions(Permission.VerificationManage)
  @ApiOkResponse({ description: 'Update global verification settings' })
  async patchSettings(
    @Body() dto: UpdateVerificationSettingsDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<VerificationSettingsDto> {
    return this.updateSettings.execute({
      actorId: user.sub,
      patch: dto,
    });
  }

  @Get('verification/status')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({ description: 'Get verification readiness and pause status' })
  async status(): Promise<VerificationStatusDto> {
    return this.getStatus.execute();
  }

  @Get('sightings/spot-checks')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({
    description: 'List ml_verified sightings flagged for spot check',
  })
  async spotChecks(@Query('caseId') caseId?: string): Promise<SightingDto[]> {
    return this.sampleSpotChecks.execute(caseId);
  }

  @Patch('cases/:id/auto-verify')
  @Permissions(Permission.VerificationManage)
  @ApiOkResponse({ description: 'Toggle per-case auto-verification' })
  async toggleCase(
    @Param('id') id: string,
    @Body() dto: ToggleAutoVerifyDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<{ id: string; autoVerify: boolean }> {
    const existing = this.caseRepo ? await this.caseRepo.findById(id) : null;
    if (!existing) {
      throw new NotFoundException(`Case '${id}' not found`);
    }
    await this.caseRepo!.update(id, { autoVerify: dto.enabled });
    await this.auditWriter.record({
      type: AuditEventType.CaseUpdated,
      actorId: user.sub,
      subjectType: 'case',
      subjectId: id,
      payload: { autoVerify: dto.enabled },
    });
    return { id, autoVerify: dto.enabled };
  }

  @Patch('cameras/:id/auto-verify')
  @Permissions(Permission.VerificationManage)
  @ApiOkResponse({ description: 'Toggle per-camera auto-verification' })
  async toggleCamera(
    @Param('id') id: string,
    @Body() dto: ToggleAutoVerifyDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<{ id: string; autoVerifyEnabled: boolean }> {
    const existing = this.cameraRepo
      ? await this.cameraRepo.findById(id)
      : null;
    if (!existing) {
      throw new NotFoundException(`Camera '${id}' not found`);
    }
    await this.cameraRepo!.update(id, { autoVerifyEnabled: dto.enabled });
    await this.auditWriter.record({
      type: AuditEventType.CameraUpdated,
      actorId: user.sub,
      subjectType: 'camera',
      subjectId: id,
      payload: { autoVerifyEnabled: dto.enabled },
    });
    return { id, autoVerifyEnabled: dto.enabled };
  }
}
