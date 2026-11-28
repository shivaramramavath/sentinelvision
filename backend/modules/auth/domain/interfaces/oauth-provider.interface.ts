export type OAuthProviderName = 'google' | 'github';

export interface OAuthProfile {
  provider: OAuthProviderName;
  providerId: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export interface IOAuthProvider {
  readonly name: OAuthProviderName;
  authorizeUrl(state: string): string;
  exchange(code: string): Promise<OAuthProfile>;
}
