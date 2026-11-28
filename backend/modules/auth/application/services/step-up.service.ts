import { randomInt } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { MailQueueService } from '../../../mail/application/services/mail-queue.service.js';
import type { IUserRepository } from '../../../users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../../users/users.tokens.js';
import type { StepUpMethod } from '../../domain/interfaces/step-up-verifier.interface.js';
import { OtpStepUpVerifier } from '../../infrastructure/security/otp-step-up.verifier.js';
import { PasswordStepUpVerifier } from '../../infrastructure/security/password-step-up.verifier.js';
import { sha256Hex } from '../../infrastructure/security/token.js';

const STEP_UP_TTL_SEC = 300;
const OTP_TTL_SEC = 300;
const OTP_COOLDOWN_SEC = 60;
const OTP_SEND_WINDOW_SEC = 900;
const OTP_MAX_SENDS_PER_WINDOW = 3;

@Injectable()
export class StepUpService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly mailQueue: MailQueueService,
    private readonly passwordVerifier: PasswordStepUpVerifier,
    private readonly otpVerifier: OtpStepUpVerifier,
  ) {}

  async sendOtp(userId: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AppException(
        'USER_NOT_FOUND',
        'User not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const cooldownKey = `otp:cooldown:${userId}`;
    const inCooldown = await this.redis.get(cooldownKey);
    if (inCooldown) {
      throw new AppException(
        'AUTH_OTP_COOLDOWN',
        'Please wait before requesting another verification code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const sendKey = `otp:send:${userId}`;
    const sendCount = await this.redis.incr(sendKey);
    if (sendCount === 1) {
      await this.redis.expire(sendKey, OTP_SEND_WINDOW_SEC);
    }
    if (sendCount > OTP_MAX_SENDS_PER_WINDOW) {
      throw new AppException(
        'AUTH_OTP_RATE_LIMITED',
        'Too many verification code requests. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.redis.set(
      `otp:${userId}`,
      JSON.stringify({ hash: sha256Hex(code), attempts: 0 }),
      'EX',
      OTP_TTL_SEC,
    );
    await this.redis.set(cooldownKey, '1', 'EX', OTP_COOLDOWN_SEC);
    await this.mailQueue.enqueueStepUpOtp(user.email, code);
  }

  async verify(
    userId: string,
    sid: string,
    input: { password?: string; otp?: string },
  ): Promise<{ verified: true; expiresIn: number }> {
    let method: StepUpMethod;
    let credential: string;

    if (input.password) {
      method = 'password';
      credential = input.password;
    } else if (input.otp) {
      method = 'otp';
      credential = input.otp;
    } else {
      throw new AppException(
        'VALIDATION_FAILED',
        'Provide either password or 6-digit otp.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const verifier =
      method === 'password' ? this.passwordVerifier : this.otpVerifier;
    const valid = await verifier.verify(userId, credential);
    if (!valid) {
      throw new AppException(
        'AUTH_STEP_UP_FAILED',
        'Step-up verification failed.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    await this.redis.set(`stepup:${sid}`, '1', 'EX', STEP_UP_TTL_SEC);
    return { verified: true, expiresIn: STEP_UP_TTL_SEC };
  }

  async hasRecentStepUp(sid: string): Promise<boolean> {
    const val = await this.redis.get(`stepup:${sid}`);
    return val === '1';
  }
}
