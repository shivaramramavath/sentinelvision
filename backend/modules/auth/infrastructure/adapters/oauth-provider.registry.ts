import { Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import type {
  IOAuthProvider,
  OAuthProviderName,
} from '../../domain/interfaces/oauth-provider.interface.js';
import { GithubProvider } from './github.provider.js';
import { GoogleProvider } from './google.provider.js';

@Injectable()
export class OAuthProviderRegistry {
  private readonly providers: Map<OAuthProviderName, IOAuthProvider>;

  constructor(google: GoogleProvider, github: GithubProvider) {
    this.providers = new Map<OAuthProviderName, IOAuthProvider>([
      ['google', google],
      ['github', github],
    ]);
  }

  get(name: OAuthProviderName): IOAuthProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new AppException(
        'OAUTH_UNSUPPORTED_PROVIDER',
        `Unsupported OAuth provider: ${name}`,
        400,
      );
    }
    return provider;
  }
}
