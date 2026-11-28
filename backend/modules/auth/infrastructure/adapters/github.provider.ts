import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { InfraError } from '../../../../libs/core/application/exceptions/base.exception.js';
import type { OAuthProfile } from '../../domain/interfaces/oauth-provider.interface.js';
import { BaseOAuthProvider } from './base-oauth.provider.js';

@Injectable()
export class GithubProvider extends BaseOAuthProvider {
  readonly name = 'github' as const;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    super();
  }

  protected authorizeBase(): string {
    return 'https://github.com/login/oauth/authorize';
  }

  protected tokenEndpoint(): string {
    return 'https://github.com/login/oauth/access_token';
  }

  protected scopes(): string[] {
    return ['read:user', 'user:email'];
  }

  protected clientId(): string | undefined {
    return this.config.GITHUB_CLIENT_ID;
  }

  protected clientSecret(): string | undefined {
    return this.config.GITHUB_CLIENT_SECRET;
  }

  protected redirectBase(): string {
    return this.config.OAUTH_REDIRECT_BASE;
  }

  protected override callbackUrl(): string {
    return this.config.GITHUB_CALLBACK_URL ?? super.callbackUrl();
  }

  protected async fetchProfile(accessToken: string): Promise<OAuthProfile> {
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
    };

    const [userRes, emailsRes] = await Promise.all([
      fetch('https://api.github.com/user', { headers }),
      fetch('https://api.github.com/user/emails', { headers }),
    ]);

    if (!userRes.ok || !emailsRes.ok) {
      throw new InfraError(
        'OAuth:github',
        `GitHub profile fetch failed (${userRes.status}/${emailsRes.status})`,
        userRes.status >= 500 || emailsRes.status >= 500,
      );
    }

    const user = (await userRes.json()) as {
      id: number | string;
      name?: string;
      login?: string;
    };
    const emails = (await emailsRes.json()) as Array<{
      email: string;
      primary: boolean;
      verified: boolean;
    }>;

    const primaryVerified =
      emails.find((e) => e.primary && e.verified) ??
      emails.find((e) => e.verified);

    return {
      provider: 'github',
      providerId: String(user.id),
      email: (primaryVerified?.email ?? '').trim().toLowerCase(),
      emailVerified: Boolean(primaryVerified?.verified),
      name: (user.name ?? user.login ?? 'GitHub User').trim(),
    };
  }
}
