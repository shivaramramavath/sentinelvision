import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { StaticRolePermissionsResolver } from './application/services/role-permissions.resolver.js';
import { RbacController } from './presentation/controllers/rbac.controller.js';
import { DenyByDefaultGuard } from './presentation/guards/deny-by-default.guard.js';
import { FourEyesGuard } from './presentation/guards/four-eyes.guard.js';
import { PermissionsGuard } from './presentation/guards/permissions.guard.js';
import { RolesGuard } from './presentation/guards/roles.guard.js';
import { ROLE_PERMISSIONS_RESOLVER } from './rbac.tokens.js';

@Module({
  imports: [UsersModule],
  controllers: [RbacController],
  providers: [
    {
      provide: ROLE_PERMISSIONS_RESOLVER,
      useClass: StaticRolePermissionsResolver,
    },
    DenyByDefaultGuard,
    RolesGuard,
    PermissionsGuard,
    FourEyesGuard,
  ],
  exports: [
    ROLE_PERMISSIONS_RESOLVER,
    DenyByDefaultGuard,
    RolesGuard,
    PermissionsGuard,
    FourEyesGuard,
  ],
})
export class RbacModule {}
