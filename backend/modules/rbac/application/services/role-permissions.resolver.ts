import { Injectable } from '@nestjs/common';
import type { Permission } from '../../domain/enums/permissions.enum.js';
import type { Role } from '../../domain/enums/roles.enum.js';
import type { IRolePermissionsResolver } from '../../domain/interfaces/role-permissions-resolver.interface.js';
import { ROLE_PERMISSIONS } from '../../domain/permissions.map.js';

@Injectable()
export class StaticRolePermissionsResolver implements IRolePermissionsResolver {
  private readonly cache = new Map<Role, ReadonlySet<Permission>>();

  permissionsFor(role: Role): ReadonlySet<Permission> {
    let set = this.cache.get(role);
    if (!set) {
      set = new Set<Permission>(ROLE_PERMISSIONS[role] ?? []);
      this.cache.set(role, set);
    }
    return set;
  }
}
