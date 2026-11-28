import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { UserEntity } from '../entities/user.entity.js';

export interface IUserRepository extends IRepository<UserEntity> {
  findByEmail(
    email: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null>;
  markVerified(id: string, ctx?: TxSessionContext): Promise<UserEntity | null>;
  updatePasswordHash(
    id: string,
    passwordHash: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null>;
}
