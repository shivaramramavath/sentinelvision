import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { UsersService } from '../../../users/application/services/users.service.js';
import { UserStatus } from '../../../users/domain/enums/user.enums.js';
import { Permission } from '../../domain/enums/permissions.enum.js';
import type { IRolePermissionsResolver } from '../../domain/interfaces/role-permissions-resolver.interface.js';
import { ROLE_PERMISSIONS_RESOLVER } from '../../rbac.tokens.js';
import { REQUIRE_SECOND_APPROVER_KEY } from '../decorators/rbac.decorators.js';

@Injectable()
export class FourEyesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly usersService: UsersService,
    @Inject(ROLE_PERMISSIONS_RESOLVER)
    private readonly resolver: IRolePermissionsResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const required = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_SECOND_APPROVER_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) {
      return true;
    }

    const req = context.switchToHttp().getRequest<
      Request & {
        user?: AccessClaims;
        body?: { approverId?: string };
      }
    >();

    if (!req.user) {
      throw new AppException(
        'FOUR_EYES_UNAUTHORIZED',
        'Missing requester',
        403,
      );
    }

    const approverId =
      req.body?.approverId ?? req.header('x-approver-id') ?? '';
    if (!approverId) {
      throw new AppException(
        'FOUR_EYES_APPROVER_REQUIRED',
        'Second approver ID is required',
        403,
      );
    }

    if (approverId === req.user.sub) {
      throw new AppException(
        'FOUR_EYES_SELF_APPROVAL_FORBIDDEN',
        'Second approver must differ from requester',
        403,
      );
    }

    const approver = await this.usersService.findById(approverId);
    if (!approver || approver.status !== UserStatus.Active) {
      throw new AppException(
        'FOUR_EYES_APPROVER_INVALID',
        'Second approver does not exist or is not active',
        403,
      );
    }

    const approverPerms = this.resolver.permissionsFor(approver.role);
    if (!approverPerms.has(Permission.CandidatesApprove)) {
      throw new AppException(
        'FOUR_EYES_APPROVER_FORBIDDEN',
        'Second approver lacks candidates:approve permission',
        403,
      );
    }

    return true;
  }
}
