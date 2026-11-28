import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseService } from '../../../../libs/core/application/services/base.service.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { MailQueueService } from '../../../mail/application/services/mail-queue.service.js';
import { Role, UserStatus } from '../../../users/domain/enums/user.enums.js';
import { UsersService } from '../../../users/application/services/users.service.js';
import { PASSWORD_HASHER } from '../../auth.tokens.js';
import {
  AUTH_EVENTS,
  EmailVerified,
  UserRegistered,
} from '../../domain/events/auth.events.js';
import type { IPasswordHasher } from '../../domain/interfaces/password-hasher.interface.js';
import {
  generateRandomToken,
  sha256Hex,
} from '../../infrastructure/security/token.js';
import type {
  RegisterDto,
  ResendVerificationDto,
  VerifyEmailDto,
} from '../dto/auth.dto.js';
import { PasswordPolicy } from '../validators/password.policy.js';

const VERIFY_TTL_SEC = 24 * 60 * 60; // 24 hours
const RESEND_WINDOW_SEC = 60 * 60; // 1 hour
const RESEND_MAX_PER_HOUR = 3;

const GENERIC_REGISTER_MSG =
  'If the email is eligible, a verification link has been sent.';

@Injectable()
export class AuthRegistrationService extends BaseService {
  protected readonly serviceName = AuthRegistrationService.name;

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

  async register(
    dto: RegisterDto,
    role: Role = Role.Viewer,
  ): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const violations = this.passwordPolicy.validate(dto.password, email);
    if (violations.length > 0) {
      throw new AppException(
        'PASSWORD_POLICY_VIOLATION',
        'Password does not meet security requirements',
        400,
        { fields: { password: violations } },
      );
    }

    const existing = await this.usersService.findByEmail(email);
    if (existing) {
      // Never reveal whether an email exists
      return { message: GENERIC_REGISTER_MSG };
    }

    const passwordHash = await this.hasher.hash(dto.password);
    const user = await this.usersService.createPendingUser({
      email,
      passwordHash,
      name: dto.name,
      role,
    });

    await this.issueVerificationToken(user.id, user.email);
    this.eventEmitter.emit(
      AUTH_EVENTS.UserRegistered,
      new UserRegistered(user.id, user.email),
    );

    return { message: GENERIC_REGISTER_MSG };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ message: string }> {
    const key = `verify:${sha256Hex(dto.token)}`;
    const userId = await this.redis.get(key);
    if (!userId) {
      throw new AppException(
        'INVALID_VERIFICATION_TOKEN',
        'Verification token is invalid or expired',
        400,
      );
    }

    const user = await this.usersService.markVerified(userId);
    await this.redis.del(key);

    if (!user) {
      throw new AppException(
        'INVALID_VERIFICATION_TOKEN',
        'Verification token is invalid or expired',
        400,
      );
    }

    this.eventEmitter.emit(
      AUTH_EVENTS.EmailVerified,
      new EmailVerified(user.id, user.email),
    );

    return { message: 'Email verified successfully.' };
  }

  async resendVerification(
    dto: ResendVerificationDto,
  ): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const rlKey = `rl:resend:${sha256Hex(email)}`;
    const count = await this.redis.incr(rlKey);
    if (count === 1) {
      await this.redis.expire(rlKey, RESEND_WINDOW_SEC);
    }
    if (count > RESEND_MAX_PER_HOUR) {
      throw new AppException(
        'RATE_LIMITED',
        'Too many verification requests. Please try again later.',
        429,
      );
    }

    const user = await this.usersService.findByEmail(email);
    if (user && !user.emailVerified && user.status === UserStatus.Pending) {
      await this.issueVerificationToken(user.id, user.email);
    }

    return { message: GENERIC_REGISTER_MSG };
  }

  private async issueVerificationToken(
    userId: string,
    email: string,
  ): Promise<void> {
    const rawToken = generateRandomToken(32);
    const key = `verify:${sha256Hex(rawToken)}`;
    await this.redis.set(key, userId, 'EX', VERIFY_TTL_SEC);
    const verifyUrl = `${this.config.WEB_URL.replace(/\/+$/, '')}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await this.mailQueue.enqueueVerifyEmail(email, verifyUrl);
  }
}
