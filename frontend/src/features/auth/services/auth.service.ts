import type { AxiosInstance } from 'axios';
import { BaseApiService } from '@/infrastructure/api/base/base-api.service';
import type {
  AuthActionMessage,
  AuthSessionResult,
  ForgotPasswordRequest,
  IAuthService,
  LoginRequest,
  OAuthExchangeRequest,
  PermissionsResponse,
  RegisterRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  UserDto,
  VerifyEmailRequest,
} from '../types/auth.types';

export class AuthService extends BaseApiService implements IAuthService {
  constructor(client?: AxiosInstance) {
    super(client);
  }

  async login(input: LoginRequest): Promise<AuthSessionResult> {
    try {
      const res = await this.client.post<AuthSessionResult>('/auth/login', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async register(input: RegisterRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/register', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async verifyEmail(input: VerifyEmailRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/verify-email', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async resendVerification(input: ResendVerificationRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/resend-verification', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async forgotPassword(input: ForgotPasswordRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/forgot-password', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async resetPassword(input: ResetPasswordRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/reset-password', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async refresh(): Promise<AuthSessionResult> {
    try {
      const res = await this.client.post<AuthSessionResult>('/auth/refresh');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async logout(): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/logout');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async me(): Promise<UserDto> {
    try {
      const res = await this.client.get<UserDto>('/auth/me');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async getPermissions(): Promise<PermissionsResponse> {
    try {
      const res = await this.client.get<PermissionsResponse>('/auth/permissions');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async exchangeOAuthCode(input: OAuthExchangeRequest): Promise<AuthSessionResult> {
    try {
      const res = await this.client.post<AuthSessionResult>('/auth/oauth/exchange', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}
