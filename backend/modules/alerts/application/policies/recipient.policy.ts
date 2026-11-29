import { Inject, Injectable, Optional } from '@nestjs/common';
import { Role, UserStatus } from '../../../users/domain/enums/user.enums.js';
import type { IUserRepository } from '../../../users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../../users/users.tokens.js';
import type {
  AlertCandidateContext,
  IRecipientPolicy,
  UserContext,
} from '../../domain/interfaces/alert-channels.interface.js';

@Injectable()
export class DefaultRecipientPolicy implements IRecipientPolicy {
  constructor(
    @Optional()
    @Inject(USER_REPOSITORY)
    private readonly userRepo?: IUserRepository,
  ) {}

  async recipientsFor(_ctx: AlertCandidateContext): Promise<UserContext[]> {
    if (!this.userRepo) return [];
    const [investigators, reviewers] = await Promise.all([
      this.userRepo.listUsers({
        role: Role.Investigator,
        status: UserStatus.Active,
        limit: 200,
      }),
      this.userRepo.listUsers({
        role: Role.Reviewer,
        status: UserStatus.Active,
        limit: 200,
      }),
    ]);

    const unique = new Map<string, UserContext>();
    for (const u of [...investigators.items, ...reviewers.items]) {
      unique.set(u.id, { id: u.id, email: u.email, role: u.role });
    }
    return Array.from(unique.values());
  }
}
