import { Inject, Injectable } from '@nestjs/common';
import type { IUserRepository } from '../../../users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../../users/users.tokens.js';
import { PASSWORD_HASHER } from '../../auth.tokens.js';
import type { IPasswordHasher } from '../../domain/interfaces/password-hasher.interface.js';
import type { IStepUpVerifier } from '../../domain/interfaces/step-up-verifier.interface.js';

@Injectable()
export class PasswordStepUpVerifier implements IStepUpVerifier {
  readonly method = 'password' as const;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
  ) {}

  async verify(userId: string, password: string): Promise<boolean> {
    const user = await this.users.findById(userId);
    if (!user || !user.passwordHash) {
      return false;
    }
    return this.hasher.verify(user.passwordHash, password);
  }
}
