import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { UserEntity } from '../entities/user.entity.js';
import type { Role, UserStatus } from '../enums/user.enums.js';

export interface ListUsersQuery {
  search?: string;
  role?: Role;
  status?: UserStatus;
  limit?: number;
  offset?: number;
}

export interface ListUsersResult {
  items: UserEntity[];
  total: number;
}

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
  listUsers(query: ListUsersQuery): Promise<ListUsersResult>;
  countActiveSuperAdmins(): Promise<number>;
  updateRole(id: string, role: Role): Promise<UserEntity | null>;
  updateStatus(id: string, status: UserStatus): Promise<UserEntity | null>;
  softDeleteUser(id: string): Promise<boolean>;
  linkProvider(
    id: string,
    provider: string,
    providerId: string,
  ): Promise<UserEntity | null>;
}
