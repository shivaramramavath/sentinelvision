import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import type { Permission } from '../../domain/enums/permissions.enum.js';
import type { IRolePermissionsResolver } from '../../domain/interfaces/role-permissions-resolver.interface.js';
import { ROLE_PERMISSIONS_RESOLVER } from '../../rbac.tokens.js';
import { PERMISSIONS_KEY } from '../decorators/rbac.decorators.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ROLE_PERMISSIONS_RESOLVER)
    private readonly resolver: IRolePermissionsResolver,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const required = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{ user?: AccessClaims }>();
    if (!req.user) {
      throw new AppException(
        'RBAC_FORBIDDEN',
        'Missing authenticated user',
        403,
      );
    }

    const granted = this.resolver.permissionsFor(req.user.role);
    const hasAll = required.every((perm) => granted.has(perm));
    if (!hasAll) {
      throw new AppException(
        'RBAC_FORBIDDEN',
        'Missing required permissions',
        403,
      );
    }

    return true;
  }
}
