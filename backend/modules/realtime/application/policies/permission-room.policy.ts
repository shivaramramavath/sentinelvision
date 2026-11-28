import { Inject, Injectable } from '@nestjs/common';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import type { Role as RbacRole } from '../../../rbac/domain/enums/roles.enum.js';
import type { IRolePermissionsResolver } from '../../../rbac/domain/interfaces/role-permissions-resolver.interface.js';
import { ROLE_PERMISSIONS_RESOLVER } from '../../../rbac/rbac.tokens.js';
import type {
  IRoomPolicy,
  RoomJoinRequest,
} from '../../domain/interfaces/room-policy.interface.js';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

@Injectable()
export class PermissionRoomPolicy implements IRoomPolicy {
  constructor(
    @Inject(ROLE_PERMISSIONS_RESOLVER)
    private readonly permissionsResolver: IRolePermissionsResolver,
  ) {}

  canJoin({ room, user }: RoomJoinRequest): boolean {
    const colonIndex = room.indexOf(':');
    if (colonIndex <= 0) {
      return false;
    }

    const prefix = room.slice(0, colonIndex);
    const targetId = room.slice(colonIndex + 1);

    if (!SAFE_ID_PATTERN.test(targetId)) {
      return false;
    }

    const permissions = this.permissionsResolver.permissionsFor(
      user.role as unknown as RbacRole,
    );

    switch (prefix) {
      case 'case':
        return permissions.has(Permission.CasesRead);
      case 'camera':
        return permissions.has(Permission.CamerasRead);
      case 'user':
        return targetId === user.userId;
      case 'role':
        return targetId === user.role;
      default:
        return false;
    }
  }
}
