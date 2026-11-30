import { Body, Controller, Get, Inject, Patch } from '@nestjs/common';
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
import type {
  ISettingsService,
  SystemSettingsBundle,
} from '../../domain/interfaces/system-setting-repository.interface.js';
import { SETTINGS_SERVICE } from '../../settings.tokens.js';

@ApiTags('Admin Settings')
@ApiBearerAuth()
@Controller('admin/settings')
@Roles(Role.SuperAdmin)
export class SettingsController {
  constructor(
    @Inject(SETTINGS_SERVICE) private readonly settings: ISettingsService,
  ) {}

  @Get()
  @Permissions(Permission.AuditRead)
  @ApiOkResponse({ description: 'Get typed system settings bundle' })
  async getAll(): Promise<SystemSettingsBundle> {
    return this.settings.getAll();
  }

  @Patch()
  @Permissions(Permission.AuditRead)
  @RequireStepUp()
  @ApiOkResponse({ description: 'Update a system setting key' })
  async update(
    @Body() body: { key: string; value: unknown },
    @CurrentUser() user: AccessClaims,
  ): Promise<SystemSettingsBundle> {
    return this.settings.updateKey(body.key, body.value, user.sub);
  }
}
