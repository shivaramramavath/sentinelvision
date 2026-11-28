import type { Role, UserDto, UserStatus } from '@/features/auth/types/auth.types';
import type { components } from '@/infrastructure/api/generated/schema.d';

export type UpdateUserRoleRequest = components['schemas']['UpdateUserRoleDto'];
export type UpdateUserStatusRequest = components['schemas']['UpdateUserStatusDto'];

export interface ListUsersQuery {
  page?: number;
  limit?: number;
  role?: Role;
  status?: UserStatus;
}

export interface PaginatedUsers {
  items: UserDto[];
  total: number;
  page: number;
  limit: number;
}

export interface IUserService {
  list(query?: ListUsersQuery): Promise<PaginatedUsers>;
  getById(id: string): Promise<UserDto>;
  updateRole(id: string, input: UpdateUserRoleRequest): Promise<UserDto>;
  updateStatus(id: string, input: UpdateUserStatusRequest): Promise<UserDto>;
  remove(id: string): Promise<void>;
}
