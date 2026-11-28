import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import {
  AUTH_EVENTS,
  UserDisabled,
} from '../../../auth/domain/events/auth.events.js';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { Role, UserStatus } from '../../domain/enums/user.enums.js';
import type {
  IUserRepository,
  ListUsersQuery,
} from '../../domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../users.tokens.js';
import type { UserDto } from '../dto/user.dto.js';
import { UserMapper } from '../mappers/user.mapper.js';

export interface CreatePendingUserInput {
  email: string;
  passwordHash: string;
  name: string;
  role?: Role;
}

@Injectable()
export class UsersService extends BaseService {
  protected readonly serviceName = UsersService.name;

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    private readonly userMapper: UserMapper,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  async findByEmail(
    email: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    return this.userRepository.findByEmail(email.trim().toLowerCase(), ctx);
  }

  async findById(
    id: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    return this.userRepository.findById(id, ctx);
  }

  async createPendingUser(
    input: CreatePendingUserInput,
    ctx?: TxSessionContext,
  ): Promise<UserEntity> {
    return this.userRepository.create(
      {
        email: input.email.trim().toLowerCase(),
        passwordHash: input.passwordHash,
        name: input.name.trim(),
        role: input.role ?? Role.Viewer,
        status: UserStatus.Pending,
        emailVerified: false,
        providers: [],
      },
      ctx,
    );
  }

  async createActiveOAuthUser(input: {
    email: string;
    name: string;
    provider: string;
    providerId: string;
  }): Promise<UserEntity> {
    return this.userRepository.create({
      email: input.email.trim().toLowerCase(),
      name: input.name.trim(),
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [{ provider: input.provider, providerId: input.providerId }],
    });
  }

  async linkOAuthProvider(
    id: string,
    provider: string,
    providerId: string,
  ): Promise<UserEntity | null> {
    return this.userRepository.linkProvider(id, provider, providerId);
  }

  async markVerified(
    id: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    return this.userRepository.markVerified(id, ctx);
  }

  async updatePasswordHash(
    id: string,
    passwordHash: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    return this.userRepository.updatePasswordHash(id, passwordHash, ctx);
  }

  async updateName(id: string, name: string): Promise<UserDto> {
    const updated = await this.userRepository.update(id, {
      name: name.trim(),
    });
    if (!updated) {
      throw new AppException('USER_NOT_FOUND', 'User not found', 404);
    }
    return this.userMapper.toDto(updated);
  }

  async listUsers(
    query: ListUsersQuery,
  ): Promise<{ items: UserDto[]; total: number }> {
    const res = await this.userRepository.listUsers(query);
    return {
      items: res.items.map((u) => this.userMapper.toDto(u)),
      total: res.total,
    };
  }

  async getUserDtoOrThrow(id: string): Promise<UserDto> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new AppException('USER_NOT_FOUND', 'User not found', 404);
    }
    return this.userMapper.toDto(user);
  }

  async updateRole(
    actorId: string,
    targetId: string,
    role: Role,
  ): Promise<UserDto> {
    if (actorId === targetId) {
      throw new AppException(
        'SELF_DEMOTION_FORBIDDEN',
        'Cannot change your own role',
        400,
      );
    }

    const target = await this.userRepository.findById(targetId);
    if (!target) {
      throw new AppException('USER_NOT_FOUND', 'User not found', 404);
    }

    if (target.role === Role.SuperAdmin && role !== Role.SuperAdmin) {
      const count = await this.userRepository.countActiveSuperAdmins();
      if (count <= 1) {
        throw new AppException(
          'LAST_SUPER_ADMIN',
          'Cannot demote the last active super_admin',
          400,
        );
      }
    }

    const updated = await this.userRepository.updateRole(targetId, role);
    return this.userMapper.toDto(updated!);
  }

  async updateStatus(
    actorId: string,
    targetId: string,
    status: UserStatus,
  ): Promise<UserDto> {
    if (actorId === targetId && status === UserStatus.Disabled) {
      throw new AppException(
        'SELF_DISABLE_FORBIDDEN',
        'Cannot disable your own account',
        400,
      );
    }

    const target = await this.userRepository.findById(targetId);
    if (!target) {
      throw new AppException('USER_NOT_FOUND', 'User not found', 404);
    }

    if (
      target.role === Role.SuperAdmin &&
      target.status === UserStatus.Active &&
      status !== UserStatus.Active
    ) {
      const count = await this.userRepository.countActiveSuperAdmins();
      if (count <= 1) {
        throw new AppException(
          'LAST_SUPER_ADMIN',
          'Cannot disable the last active super_admin',
          400,
        );
      }
    }

    const updated = await this.userRepository.updateStatus(targetId, status);
    if (status === UserStatus.Disabled) {
      this.eventEmitter.emit(
        AUTH_EVENTS.UserDisabled,
        new UserDisabled(targetId),
      );
    }
    return this.userMapper.toDto(updated!);
  }

  async softDeleteUser(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId) {
      throw new AppException(
        'SELF_DISABLE_FORBIDDEN',
        'Cannot delete your own account',
        400,
      );
    }

    const target = await this.userRepository.findById(targetId);
    if (!target) {
      throw new AppException('USER_NOT_FOUND', 'User not found', 404);
    }

    if (
      target.role === Role.SuperAdmin &&
      target.status === UserStatus.Active
    ) {
      const count = await this.userRepository.countActiveSuperAdmins();
      if (count <= 1) {
        throw new AppException(
          'LAST_SUPER_ADMIN',
          'Cannot delete the last active super_admin',
          400,
        );
      }
    }

    await this.userRepository.softDeleteUser(targetId);
    this.eventEmitter.emit(
      AUTH_EVENTS.UserDisabled,
      new UserDisabled(targetId),
    );
  }
}
