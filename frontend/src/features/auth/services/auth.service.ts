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
  SessionItem,
  StepUpRequest,
  StepUpResponse,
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

  async mobileLogin(input: LoginRequest): Promise<AuthSessionResult> {
    try {
      const res = await this.client.post<AuthSessionResult>('/auth/mobile/login', input);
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

  async mobileRegister(input: RegisterRequest): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/mobile/register', input);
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

  async stepUp(input: StepUpRequest): Promise<StepUpResponse> {
    try {
      const res = await this.client.post<StepUpResponse>('/auth/step-up', input);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async sendStepUpOtp(): Promise<AuthActionMessage> {
    try {
      const res = await this.client.post<AuthActionMessage>('/auth/step-up/otp');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async listSessions(): Promise<SessionItem[]> {
    try {
      const res = await this.client.get<SessionItem[]>('/auth/sessions');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async revokeSession(sid: string): Promise<AuthActionMessage> {
    try {
      const res = await this.client.delete<AuthActionMessage>(`/auth/sessions/${sid}`);
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async revokeOtherSessions(): Promise<{ revokedCount: number }> {
    try {
      const res = await this.client.delete<{ revokedCount: number }>('/auth/sessions');
      return res.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }
}
