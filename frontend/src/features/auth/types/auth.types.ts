import type { components } from '@/infrastructure/api/generated/schema.d';

export type Role = 'super_admin' | 'investigator' | 'reviewer' | 'viewer' | 'mobile_operator';

export type UserStatus = 'pending' | 'active' | 'disabled';

export type Permission =
  | 'users:manage'
  | 'cameras:read'
  | 'cameras:manage'
  | 'devices:approve'
  | 'cases:read'
  | 'cases:write'
  | 'cases:close'
  | 'references:write'
  | 'search:run'
  | 'candidates:read'
  | 'candidates:review'
  | 'candidates:approve'
  | 'sightings:read'
  | 'evidence:read'
  | 'evidence:verify'
  | 'reports:create'
  | 'alerts:read'
  | 'audit:read'
  | 'thresholds:manage'
  | 'verification:manage'
  | 'learning:manage'
  | 'models:read'
  | 'stream:publish';

export interface UserDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type LoginRequest = components['schemas']['LoginDto'];
export type RegisterRequest = components['schemas']['RegisterDto'];
export type VerifyEmailRequest = components['schemas']['VerifyEmailDto'];
export type ResendVerificationRequest = components['schemas']['ResendVerificationDto'];
export type ForgotPasswordRequest = components['schemas']['ForgotPasswordDto'];
export type ResetPasswordRequest = components['schemas']['ResetPasswordDto'];
export type OAuthExchangeRequest = components['schemas']['OAuthExchangeDto'];
export type AuthActionMessage = components['schemas']['AuthActionResponseDto'];

export interface AuthSessionResult {
  accessToken: string;
  expiresIn: number;
  user: UserDto;
}

export interface PermissionsResponse {
  role: Role;
  permissions: Permission[];
}

export interface AuthState {
  status: 'loading' | 'authenticated' | 'anonymous';
  accessToken: string | null;
  user: UserDto | null;
  permissions: Permission[];
}

export interface AuthActions {
  setSession(token: string, user: UserDto, permissions?: Permission[]): void;
  setPermissions(permissions: Permission[]): void;
  setAnonymous(): void;
  clear(): void;
  can(permission: Permission): boolean;
}

export interface SessionItem {
  sid: string;
  deviceLabel: string;
  ip: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

export interface StepUpRequest {
  password?: string;
  otp?: string;
}

export interface StepUpResponse {
  verified: boolean;
  expiresIn: number;
}

export interface IAuthService {
  login(input: LoginRequest): Promise<AuthSessionResult>;
  mobileLogin(input: LoginRequest): Promise<AuthSessionResult>;
  register(input: RegisterRequest): Promise<AuthActionMessage>;
  mobileRegister(input: RegisterRequest): Promise<AuthActionMessage>;
  verifyEmail(input: VerifyEmailRequest): Promise<AuthActionMessage>;
  resendVerification(input: ResendVerificationRequest): Promise<AuthActionMessage>;
  forgotPassword(input: ForgotPasswordRequest): Promise<AuthActionMessage>;
  resetPassword(input: ResetPasswordRequest): Promise<AuthActionMessage>;
  refresh(): Promise<AuthSessionResult>;
  logout(): Promise<AuthActionMessage>;
  me(): Promise<UserDto>;
  getPermissions(): Promise<PermissionsResponse>;
  exchangeOAuthCode(input: OAuthExchangeRequest): Promise<AuthSessionResult>;
  stepUp(input: StepUpRequest): Promise<StepUpResponse>;
  sendStepUpOtp(): Promise<AuthActionMessage>;
  listSessions(): Promise<SessionItem[]>;
  revokeSession(sid: string): Promise<AuthActionMessage>;
  revokeOtherSessions(): Promise<{ revokedCount: number }>;
}
