import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import { UserMapper } from '../../../users/application/mappers/user.mapper.js';
import { UsersService } from '../../../users/application/services/users.service.js';
import { UserStatus } from '../../../users/domain/enums/user.enums.js';
import {
  SESSION_LIMIT_STRATEGY,
  SESSION_STORE,
  TOKEN_SERVICE,
} from '../../auth.tokens.js';
import {
  AUTH_EVENTS,
  LoginSucceeded,
  SessionEvicted,
} from '../../domain/events/auth.events.js';
import type {
  OAuthProfile,
  OAuthProviderName,
} from '../../domain/interfaces/oauth-provider.interface.js';
import type { ISessionStore } from '../../domain/interfaces/session-store.interface.js';
import type { ITokenService } from '../../domain/interfaces/token-service.interface.js';
import { OAuthProviderRegistry } from '../../infrastructure/adapters/oauth-provider.registry.js';
import { parseDeviceLabel } from '../../infrastructure/security/device-label.js';
import {
  generateRandomToken,
  sha256Hex,
} from '../../infrastructure/security/token.js';
import type { LoginResponseDto } from '../dto/auth.dto.js';
import { OAuthStateService } from './oauth-state.service.js';
import type { ISessionLimitStrategy } from './session-limit.strategy.js';

@Injectable()
export class OAuthService extends BaseService {
  protected readonly serviceName = OAuthService.name;

  constructor(
    private readonly registry: OAuthProviderRegistry,
    private readonly stateService: OAuthStateService,
    private readonly usersService: UsersService,
    private readonly userMapper: UserMapper,
    @Inject(TOKEN_SERVICE) private readonly tokenService: ITokenService,
    @Inject(SESSION_STORE) private readonly sessionStore: ISessionStore,
    @Inject(SESSION_LIMIT_STRATEGY)
    private readonly sessionLimitStrategy: ISessionLimitStrategy,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  async startAuth(providerName: OAuthProviderName): Promise<string> {
    const provider = this.registry.get(providerName);
    const state = await this.stateService.issueState(providerName);
    return provider.authorizeUrl(state);
  }

  async handleCallback(
    providerName: OAuthProviderName,
    code: string,
    state: string,
    meta: { ip: string; userAgent: string },
  ): Promise<{ refreshToken: string; redirectUrl: string }> {
    await this.stateService.consumeState(state, providerName);
    const provider = this.registry.get(providerName);
    const profile = await provider.exchange(code);
    return this.handleProfile(profile, meta);
  }

  async handleProfile(
    profile: OAuthProfile,
    meta: { ip: string; userAgent: string },
  ): Promise<{ refreshToken: string; redirectUrl: string }> {
    if (!profile.emailVerified || !profile.email) {
      throw new AppException(
        'OAUTH_EMAIL_NOT_VERIFIED',
        'OAuth provider email must be verified',
        403,
      );
    }

    const email = profile.email.trim().toLowerCase();
    let user = await this.usersService.findByEmail(email);

    if (user) {
      if (user.status === UserStatus.Disabled) {
        throw new AppException(
          'AUTH_ACCOUNT_DISABLED',
          'Account is disabled',
          403,
        );
      }
      const alreadyLinked = user.providers.some(
        (p) =>
          p.provider === profile.provider &&
          p.providerId === profile.providerId,
      );
      if (!alreadyLinked) {
        user =
          (await this.usersService.linkOAuthProvider(
            user.id,
            profile.provider,
            profile.providerId,
          )) ?? user;
      }
      if (!user.emailVerified) {
        user = (await this.usersService.markVerified(user.id)) ?? user;
      }
    } else {
      user = await this.usersService.createActiveOAuthUser({
        email,
        name: profile.name,
        provider: profile.provider,
        providerId: profile.providerId,
      });
    }

    const limit = this.sessionLimitStrategy.limitFor(user.role);
    const existingSessions = await this.sessionStore.listByUser(user.id);
    if (existingSessions.length >= limit) {
      const sorted = [...existingSessions].sort(
        (a, b) => a.createdAt - b.createdAt,
      );
      const toEvict = sorted.slice(0, existingSessions.length - limit + 1);
      for (const oldSession of toEvict) {
        await this.sessionStore.delete(user.id, oldSession.sid);
        this.eventEmitter.emit(
          AUTH_EVENTS.SessionEvicted,
          new SessionEvicted(user.id, oldSession.sid, user.role),
        );
      }
    }

    const sid = crypto.randomUUID();
    const family = crypto.randomUUID();
    const refreshToken = generateRandomToken(48);
    const now = Date.now();

    await this.sessionStore.create({
      userId: user.id,
      sid,
      family,
      refreshHash: sha256Hex(refreshToken),
      deviceLabel: parseDeviceLabel(meta.userAgent),
      ip: meta.ip,
      userAgent: meta.userAgent,
      createdAt: now,
      lastUsedAt: now,
      aud: 'web',
    });

    const oneTimeCode = await this.stateService.issueOneTimeCode(user.id, sid);
    this.eventEmitter.emit(
      AUTH_EVENTS.LoginSucceeded,
      new LoginSucceeded(user.id, sid, meta.ip, profile.provider),
    );

    const webBase = this.config.WEB_URL.replace(/\/+$/, '');
    const redirectUrl = `${webBase}/oauth/callback?code=${encodeURIComponent(oneTimeCode)}`;

    return { refreshToken, redirectUrl };
  }

  async exchangeOneTimeCode(code: string): Promise<LoginResponseDto> {
    const { userId, sid } = await this.stateService.consumeOneTimeCode(code);
    const user = await this.usersService.findById(userId);
    if (!user || user.status !== UserStatus.Active) {
      await this.sessionStore.delete(userId, sid);
      throw new AppException(
        'AUTH_ACCOUNT_DISABLED',
        'Account is not active',
        403,
      );
    }

    const session = await this.sessionStore.get(userId, sid);
    if (!session) {
      throw new AppException(
        'AUTH_SESSION_REVOKED',
        'Session is no longer active',
        401,
      );
    }

    const accessToken = this.tokenService.signAccess({
      sub: user.id,
      role: user.role,
      sid,
      aud: 'web',
    });

    return {
      accessToken,
      expiresIn: this.config.JWT_ACCESS_TTL_SEC,
      user: this.userMapper.toDto(user),
    };
  }
}
