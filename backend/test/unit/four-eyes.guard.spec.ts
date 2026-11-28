import { describe, expect, it, vi } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../../libs/core/application/exceptions/base.exception.js';
import { StaticRolePermissionsResolver } from '../../modules/rbac/application/services/role-permissions.resolver.js';
import { FourEyesGuard } from '../../modules/rbac/presentation/guards/four-eyes.guard.js';
import type { UsersService } from '../../modules/users/application/services/users.service.js';
import { UserEntity } from '../../modules/users/domain/entities/user.entity.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';

function makeUser(
  id: string,
  role: Role,
  status = UserStatus.Active,
): UserEntity {
  return new UserEntity({
    id,
    email: `${id}@example.com`,
    name: id,
    role,
    status,
    emailVerified: true,
    providers: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  });
}

function makeCtx(requesterId: string, approverId?: string): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: {
          sub: requesterId,
          role: Role.Investigator,
          sid: 's1',
          aud: 'web',
        },
        body: approverId ? { approverId } : {},
        header: () => undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('FourEyesGuard', () => {
  const resolver = new StaticRolePermissionsResolver();
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(true),
  } as unknown as Reflector;

  it('rejects missing approver, self-approval, missing/inactive approver, and unprivileged approver', async () => {
    const users = new Map<string, UserEntity>([
      ['inv-1', makeUser('inv-1', Role.Investigator, UserStatus.Active)],
      ['inv-2', makeUser('inv-2', Role.Investigator, UserStatus.Active)],
      ['rev-1', makeUser('rev-1', Role.Reviewer, UserStatus.Active)],
      ['dis-1', makeUser('dis-1', Role.SuperAdmin, UserStatus.Disabled)],
    ]);

    const usersService = {
      findById: async (id: string) => users.get(id) ?? null,
    } as unknown as UsersService;

    const guard = new FourEyesGuard(reflector, usersService, resolver);

    await expect(
      guard.canActivate(makeCtx('inv-1', undefined)),
    ).rejects.toThrow(AppException);
    await expect(guard.canActivate(makeCtx('inv-1', 'inv-1'))).rejects.toThrow(
      AppException,
    );
    await expect(
      guard.canActivate(makeCtx('inv-1', 'unknown')),
    ).rejects.toThrow(AppException);
    await expect(guard.canActivate(makeCtx('inv-1', 'dis-1'))).rejects.toThrow(
      AppException,
    );
    await expect(guard.canActivate(makeCtx('inv-1', 'rev-1'))).rejects.toThrow(
      AppException,
    );
    await expect(guard.canActivate(makeCtx('inv-1', 'inv-2'))).resolves.toBe(
      true,
    );
  });
});
