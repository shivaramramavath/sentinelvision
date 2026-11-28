import type { AxiosInstance } from 'axios';
import type { AuthActionMessage, UserDto } from '@/features/auth/types/auth.types';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import type {
  ChangePasswordRequest,
  IUserService,
  ListUsersQuery,
  PaginatedUsers,
  UpdateProfileRequest,
  UpdateUserRoleRequest,
  UpdateUserStatusRequest,
} from '../types/user.types';

export class UserService extends BaseApiService implements IUserService {
  constructor(client?: AxiosInstance) {
    super(client);
  }

  async list(query?: ListUsersQuery): Promise<PaginatedUsers> {
    try {
      const res = await this.client.get<PaginatedUsers>('/users', { params: query });
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getById(id: string): Promise<UserDto> {
    try {
      const res = await this.client.get<UserDto>(`/users/${id}`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateRole(id: string, input: UpdateUserRoleRequest): Promise<UserDto> {
    try {
      const res = await this.client.patch<UserDto>(`/users/${id}/role`, input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateStatus(id: string, input: UpdateUserStatusRequest): Promise<UserDto> {
    try {
      const res = await this.client.patch<UserDto>(`/users/${id}/status`, input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.client.delete(`/users/${id}`);
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateProfile(input: UpdateProfileRequest): Promise<UserDto> {
    try {
      const res = await this.client.patch<UserDto>('/users/me', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async changePassword(input: ChangePasswordRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/users/me/password', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}
