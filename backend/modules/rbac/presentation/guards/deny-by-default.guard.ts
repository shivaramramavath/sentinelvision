import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../../../libs/common/decorators/public.decorator.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { Permission } from '../../domain/enums/permissions.enum.js';
import type { Role } from '../../domain/enums/roles.enum.js';
import { PERMISSIONS_KEY, ROLES_KEY } from '../decorators/rbac.decorators.js';

@Injectable()
export class DenyByDefaultGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      targets,
    );
    if (isPublic) {
      return true;
    }

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    const perms = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      targets,
    );

    if ((!roles || roles.length === 0) && (!perms || perms.length === 0)) {
      throw new AppException(
        'RBAC_DENY_BY_DEFAULT',
        'Route lacks access control metadata',
        403,
      );
    }

    return true;
  }
}
