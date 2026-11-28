import { Inject, Injectable } from '@nestjs/common';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { Role, UserStatus } from '../../domain/enums/user.enums.js';
import type { IUserRepository } from '../../domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../users.tokens.js';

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
}
