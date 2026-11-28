import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Role } from '../../domain/enums/roles.enum.js';
import type { IRolePermissionsResolver } from '../../domain/interfaces/role-permissions-resolver.interface.js';
import { ROLE_PERMISSIONS_RESOLVER } from '../../rbac.tokens.js';
import { Roles } from '../decorators/rbac.decorators.js';

@ApiTags('Auth')
@ApiBearerAuth()
@Controller('auth/permissions')
export class RbacController {
  constructor(
    @Inject(ROLE_PERMISSIONS_RESOLVER)
    private readonly resolver: IRolePermissionsResolver,
  ) {}

  @Get()
  @Roles(
    Role.SuperAdmin,
    Role.Investigator,
    Role.Reviewer,
    Role.Viewer,
    Role.MobileOperator,
  )
  @ApiOkResponse({ description: 'Caller role and granted permissions' })
  getMyPermissions(@CurrentUser() user: AccessClaims): {
    role: Role;
    permissions: string[];
  } {
    return {
      role: user.role,
      permissions: Array.from(this.resolver.permissionsFor(user.role)),
    };
  }
}
