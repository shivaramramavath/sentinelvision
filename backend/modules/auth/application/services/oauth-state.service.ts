import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type { OAuthProviderName } from '../../domain/interfaces/oauth-provider.interface.js';
import { generateRandomToken } from '../../infrastructure/security/token.js';

const STATE_TTL_SEC = 5 * 60; // 5 minutes
const CODE_TTL_SEC = 60; // 60 seconds

@Injectable()
export class OAuthStateService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async issueState(provider: OAuthProviderName): Promise<string> {
    const state = generateRandomToken(24);
    await this.redis.set(`oauthstate:${state}`, provider, 'EX', STATE_TTL_SEC);
    return state;
  }

  async consumeState(
    state: string,
    expectedProvider: OAuthProviderName,
  ): Promise<void> {
    if (!state) {
      throw new AppException(
        'OAUTH_INVALID_STATE',
        'Missing OAuth state parameter',
        400,
      );
    }
    const key = `oauthstate:${state}`;
    const stored = await this.redis.get(key);
    await this.redis.del(key);
    if (!stored || stored !== expectedProvider) {
      throw new AppException(
        'OAUTH_INVALID_STATE',
        'OAuth state is invalid or expired',
        400,
      );
    }
  }

  async issueOneTimeCode(userId: string, sid: string): Promise<string> {
    const code = generateRandomToken(32);
    await this.redis.set(
      `oauthcode:${code}`,
      JSON.stringify({ userId, sid }),
      'EX',
      CODE_TTL_SEC,
    );
    return code;
  }

  async consumeOneTimeCode(
    code: string,
  ): Promise<{ userId: string; sid: string }> {
    if (!code) {
      throw new AppException(
        'OAUTH_INVALID_CODE',
        'Missing OAuth exchange code',
        400,
      );
    }
    const key = `oauthcode:${code}`;
    const raw = await this.redis.get(key);
    await this.redis.del(key);
    if (!raw) {
      throw new AppException(
        'OAUTH_INVALID_CODE',
        'OAuth exchange code is invalid or expired',
        400,
      );
    }
    return JSON.parse(raw) as { userId: string; sid: string };
  }
}
