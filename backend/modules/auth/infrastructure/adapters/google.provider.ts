import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { InfraError } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { OAuthProfile } from '../../domain/interfaces/oauth-provider.interface.js';
import { BaseOAuthProvider } from './base-oauth.provider.js';

@Injectable()
export class GoogleProvider extends BaseOAuthProvider {
  readonly name = 'google' as const;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    super();
  }

  protected authorizeBase(): string {
    return 'https://accounts.google.com/o/oauth2/v2/auth';
  }

  protected tokenEndpoint(): string {
    return 'https://oauth2.googleapis.com/token';
  }

  protected scopes(): string[] {
    return ['openid', 'email', 'profile'];
  }

  protected clientId(): string | undefined {
    return this.config.GOOGLE_CLIENT_ID;
  }

  protected clientSecret(): string | undefined {
    return this.config.GOOGLE_CLIENT_SECRET;
  }

  protected redirectBase(): string {
    return this.config.OAUTH_REDIRECT_BASE;
  }

  protected override callbackUrl(): string {
    return this.config.GOOGLE_CALLBACK_URL ?? super.callbackUrl();
  }

  protected async fetchProfile(accessToken: string): Promise<OAuthProfile> {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new InfraError(
        'OAuth:google',
        `Google userinfo failed with status ${res.status}`,
        res.status >= 500,
      );
    }
    const data = (await res.json()) as {
      sub: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    return {
      provider: 'google',
      providerId: data.sub,
      email: (data.email ?? '').trim().toLowerCase(),
      emailVerified: data.email_verified === true,
      name: data.name?.trim() || 'Google User',
    };
  }
}
