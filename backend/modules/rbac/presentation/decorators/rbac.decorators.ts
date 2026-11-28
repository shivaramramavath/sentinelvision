import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../../domain/enums/permissions.enum.js';
import type { Role } from '../../domain/enums/roles.enum.js';

export const ROLES_KEY = 'rbac:roles';
export const PERMISSIONS_KEY = 'rbac:permissions';
export const REQUIRE_SECOND_APPROVER_KEY = 'rbac:four_eyes';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const Permissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
export const RequireSecondApprover = () =>
  SetMetadata(REQUIRE_SECOND_APPROVER_KEY, true);
