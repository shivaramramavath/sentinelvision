import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import type { Role } from '../../domain/enums/roles.enum.js';
import { ROLES_KEY } from '../decorators/rbac.decorators.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{ user?: AccessClaims }>();
    if (!req.user || !requiredRoles.includes(req.user.role)) {
      throw new AppException(
        'RBAC_FORBIDDEN',
        'Insufficient role for this resource',
        403,
      );
    }

    return true;
  }
}
