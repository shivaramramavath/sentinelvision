import { InfraError } from '../../../../libs/core/application/exceptions/base.exception.js';
import type {
  IOAuthProvider,
  OAuthProfile,
  OAuthProviderName,
} from '../../domain/interfaces/oauth-provider.interface.js';

export abstract class BaseOAuthProvider implements IOAuthProvider {
  abstract readonly name: OAuthProviderName;

  protected abstract authorizeBase(): string;
  protected abstract tokenEndpoint(): string;
  protected abstract scopes(): string[];
  protected abstract clientId(): string | undefined;
  protected abstract clientSecret(): string | undefined;
  protected abstract redirectBase(): string;
  protected abstract fetchProfile(accessToken: string): Promise<OAuthProfile>;

  protected callbackUrl(): string {
    return `${this.redirectBase().replace(/\/+$/, '')}/${this.name}/callback`;
  }

  authorizeUrl(state: string): string {
    const clientId = this.clientId();
    if (!clientId) {
      throw new InfraError(
        `OAuth:${this.name}`,
        `${this.name.toUpperCase()} OAuth client ID is not configured`,
        false,
      );
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: this.callbackUrl(),
      response_type: 'code',
      scope: this.scopes().join(' '),
      state,
    });
    return `${this.authorizeBase()}?${params.toString()}`;
  }

  async exchange(code: string): Promise<OAuthProfile> {
    const clientId = this.clientId();
    const clientSecret = this.clientSecret();
    if (!clientId || !clientSecret) {
      throw new InfraError(
        `OAuth:${this.name}`,
        `${this.name.toUpperCase()} OAuth credentials are not configured`,
        false,
      );
    }

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: this.callbackUrl(),
      grant_type: 'authorization_code',
    });

    let res: Response;
    try {
      res = await fetch(this.tokenEndpoint(), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
    } catch (err) {
      throw new InfraError(
        `OAuth:${this.name}`,
        err instanceof Error
          ? err.message
          : 'OAuth token exchange network error',
        true,
      );
    }

    if (!res.ok) {
      throw new InfraError(
        `OAuth:${this.name}`,
        `OAuth token exchange failed with status ${res.status}`,
        res.status >= 500 || res.status === 429,
      );
    }

    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) {
      throw new InfraError(
        `OAuth:${this.name}`,
        'OAuth token exchange did not return access_token',
        false,
      );
    }

    return this.fetchProfile(json.access_token);
  }
}
