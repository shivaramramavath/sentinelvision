import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { MailQueueService } from '../../../mail/application/services/mail-queue.service.js';
import { UsersService } from '../../../users/application/services/users.service.js';
import { PASSWORD_HASHER } from '../../auth.tokens.js';
import {
  AUTH_EVENTS,
  PasswordChanged,
} from '../../domain/events/auth.events.js';
import type { IPasswordHasher } from '../../domain/interfaces/password-hasher.interface.js';
import {
  generateRandomToken,
  sha256Hex,
} from '../../infrastructure/security/token.js';
import type { ForgotPasswordDto, ResetPasswordDto } from '../dto/auth.dto.js';
import { PasswordPolicy } from '../validators/password.policy.js';

const RESET_TTL_SEC = 30 * 60; // 30 minutes
const GENERIC_FORGOT_MSG =
  'If an account exists for that email, a password reset link has been sent.';

@Injectable()
export class PasswordResetService extends BaseService {
  protected readonly serviceName = PasswordResetService.name;

  constructor(
    private readonly usersService: UsersService,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    private readonly passwordPolicy: PasswordPolicy,
    private readonly mailQueue: MailQueueService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(email);
    if (user) {
      const rawToken = generateRandomToken(32);
      const key = `reset:${sha256Hex(rawToken)}`;
      await this.redis.set(key, user.id, 'EX', RESET_TTL_SEC);
      const resetUrl = `${this.config.WEB_URL.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await this.mailQueue.enqueueResetPassword(user.email, resetUrl);
    }
    return { message: GENERIC_FORGOT_MSG };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const key = `reset:${sha256Hex(dto.token)}`;
    const userId = await this.redis.get(key);
    if (!userId) {
      throw new AppException(
        'INVALID_RESET_TOKEN',
        'Password reset token is invalid or expired',
        400,
      );
    }

    const user = await this.usersService.findById(userId);
    if (!user) {
      await this.redis.del(key);
      throw new AppException(
        'INVALID_RESET_TOKEN',
        'Password reset token is invalid or expired',
        400,
      );
    }

    const violations = this.passwordPolicy.validate(dto.password, user.email);
    if (violations.length > 0) {
      throw new AppException(
        'PASSWORD_POLICY_VIOLATION',
        'Password does not meet security requirements',
        400,
        { fields: { password: violations } },
      );
    }

    const newHash = await this.hasher.hash(dto.password);
    await this.usersService.updatePasswordHash(user.id, newHash);
    await this.redis.del(key);

    this.eventEmitter.emit(
      AUTH_EVENTS.PasswordChanged,
      new PasswordChanged(user.id, user.email),
    );

    return { message: 'Password reset successfully.' };
  }
}
