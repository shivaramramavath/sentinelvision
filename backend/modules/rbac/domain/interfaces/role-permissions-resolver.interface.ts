import type { Permission } from '../enums/permissions.enum.js';
import type { Role } from '../enums/roles.enum.js';

export interface IRolePermissionsResolver {
  permissionsFor(role: Role): ReadonlySet<Permission>;
}
