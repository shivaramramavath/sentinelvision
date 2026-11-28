import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import { UserMapper } from '../../../users/application/mappers/user.mapper.js';
import type { UserDto } from '../../../users/application/dto/user.dto.js';
import { UsersService } from '../../../users/application/services/users.service.js';
import { UserStatus } from '../../../users/domain/enums/user.enums.js';
import {
  LOGIN_THROTTLE,
  PASSWORD_HASHER,
  SESSION_LIMIT_STRATEGY,
  SESSION_STORE,
  TOKEN_SERVICE,
} from '../../auth.tokens.js';
import {
  AUTH_EVENTS,
  LoggedOut,
  LoginFailed,
  LoginSucceeded,
  RefreshReuseDetected,
  SessionEvicted,
} from '../../domain/events/auth.events.js';
import type { IPasswordHasher } from '../../domain/interfaces/password-hasher.interface.js';
import type { ISessionStore } from '../../domain/interfaces/session-store.interface.js';
import type { ITokenService } from '../../domain/interfaces/token-service.interface.js';
import { parseDeviceLabel } from '../../infrastructure/security/device-label.js';
import type { ILoginThrottle } from '../../infrastructure/security/login-throttle.js';
import {
  generateRandomToken,
  sha256Hex,
} from '../../infrastructure/security/token.js';
import type { LoginDto } from '../dto/auth.dto.js';
import type { ISessionLimitStrategy } from './session-limit.strategy.js';

const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export interface AuthSessionTokens {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: UserDto;
}

export interface SessionDto {
  sid: string;
  deviceLabel: string;
  ip: string;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

@Injectable()
export class AuthService extends BaseService {
  protected readonly serviceName = AuthService.name;

  constructor(
    private readonly usersService: UsersService,
    private readonly userMapper: UserMapper,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    @Inject(TOKEN_SERVICE) private readonly tokenService: ITokenService,
    @Inject(SESSION_STORE) private readonly sessionStore: ISessionStore,
    @Inject(LOGIN_THROTTLE) private readonly throttle: ILoginThrottle,
    @Inject(SESSION_LIMIT_STRATEGY)
    private readonly sessionLimitStrategy: ISessionLimitStrategy,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  async login(
    dto: LoginDto,
    meta: { ip: string; userAgent: string },
    audience: 'web' | 'mobile' = 'web',
  ): Promise<AuthSessionTokens> {
    const email = dto.email.trim().toLowerCase();

    if (await this.throttle.isLocked(email, meta.ip)) {
      this.eventEmitter.emit(
        AUTH_EVENTS.LoginFailed,
        new LoginFailed(email, meta.ip, 'THROTTLED'),
      );
      throw new AppException(
        'AUTH_INVALID_CREDENTIALS',
        'Invalid email or password',
        401,
      );
    }

    const user = await this.usersService.findByEmail(email);
    const hashToVerify = user?.passwordHash ?? DUMMY_ARGON2_HASH;
    const passwordMatches = await this.hasher.verify(
      hashToVerify,
      dto.password,
    );

    if (!user || !user.passwordHash || !passwordMatches) {
      await this.throttle.recordFailure(email, meta.ip);
      this.eventEmitter.emit(
        AUTH_EVENTS.LoginFailed,
        new LoginFailed(email, meta.ip, 'BAD_CREDENTIALS'),
      );
      throw new AppException(
        'AUTH_INVALID_CREDENTIALS',
        'Invalid email or password',
        401,
      );
    }

    if (user.status !== UserStatus.Active || !user.emailVerified) {
      await this.throttle.recordFailure(email, meta.ip);
      this.eventEmitter.emit(
        AUTH_EVENTS.LoginFailed,
        new LoginFailed(email, meta.ip, 'ACCOUNT_NOT_ACTIVE'),
      );
      throw new AppException(
        'AUTH_INVALID_CREDENTIALS',
        'Invalid email or password',
        401,
      );
    }

    await this.throttle.reset(email, meta.ip);

    // Enforce per-role session limit by evicting oldest session(s)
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
      aud: audience,
    });

    const accessToken = this.tokenService.signAccess({
      sub: user.id,
      role: user.role,
      sid,
      aud: audience,
    });

    this.eventEmitter.emit(
      AUTH_EVENTS.LoginSucceeded,
      new LoginSucceeded(user.id, sid, meta.ip),
    );

    return {
      accessToken,
      expiresIn: this.config.JWT_ACCESS_TTL_SEC,
      refreshToken,
      user: this.userMapper.toDto(user),
    };
  }

  async refresh(rawRefreshToken: string): Promise<AuthSessionTokens> {
    if (!rawRefreshToken) {
      throw new AppException(
        'AUTH_INVALID_REFRESH',
        'Refresh token is missing or invalid',
        401,
      );
    }

    const currentHash = sha256Hex(rawRefreshToken);
    const lookup = await this.sessionStore.findByRefreshHashOrPrev(currentHash);
    if (!lookup) {
      throw new AppException(
        'AUTH_INVALID_REFRESH',
        'Refresh token is invalid or expired',
        401,
      );
    }

    if (lookup.isReuse) {
      await this.sessionStore.revokeAll(lookup.session.userId);
      this.eventEmitter.emit(
        AUTH_EVENTS.RefreshReuseDetected,
        new RefreshReuseDetected(
          lookup.session.userId,
          lookup.session.sid,
          lookup.session.family,
        ),
      );
      throw new AppException(
        'AUTH_REFRESH_REUSE',
        'Refresh token reuse detected; all sessions revoked',
        401,
      );
    }

    const { session } = lookup;
    const user = await this.usersService.findById(session.userId);
    if (!user || user.status !== UserStatus.Active) {
      await this.sessionStore.delete(session.userId, session.sid);
      throw new AppException(
        'AUTH_INVALID_REFRESH',
        'Account is not active',
        401,
      );
    }

    const nextRefreshToken = generateRandomToken(48);
    await this.sessionStore.rotate(
      session.userId,
      session.sid,
      sha256Hex(nextRefreshToken),
    );

    const accessToken = this.tokenService.signAccess({
      sub: user.id,
      role: user.role,
      sid: session.sid,
      aud: session.aud,
    });

    return {
      accessToken,
      expiresIn: this.config.JWT_ACCESS_TTL_SEC,
      refreshToken: nextRefreshToken,
      user: this.userMapper.toDto(user),
    };
  }

  async logout(userId: string, sid: string): Promise<void> {
    await this.sessionStore.delete(userId, sid);
    this.eventEmitter.emit(AUTH_EVENTS.LoggedOut, new LoggedOut(userId, sid));
  }

  async me(userId: string): Promise<UserDto> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new AppException('USER_NOT_FOUND', 'User not found', 404);
    }
    return this.userMapper.toDto(user);
  }

  async listSessions(
    userId: string,
    currentSid: string,
  ): Promise<SessionDto[]> {
    const records = await this.sessionStore.listByUser(userId);
    return records
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
      .map((r) => ({
        sid: r.sid,
        deviceLabel: r.deviceLabel,
        ip: r.ip,
        createdAt: new Date(r.createdAt).toISOString(),
        lastUsedAt: new Date(r.lastUsedAt).toISOString(),
        current: r.sid === currentSid,
      }));
  }

  async revokeSession(userId: string, targetSid: string): Promise<void> {
    const existing = await this.sessionStore.get(userId, targetSid);
    if (!existing) {
      throw new AppException('SESSION_NOT_FOUND', 'Session not found', 404);
    }
    await this.sessionStore.delete(userId, targetSid);
  }

  async revokeAllSessions(
    userId: string,
    currentSid: string,
    includeCurrent: boolean,
  ): Promise<{ revokedCount: number }> {
    const revokedCount = await this.sessionStore.revokeAll(
      userId,
      includeCurrent ? undefined : currentSid,
    );
    return { revokedCount };
  }
}
