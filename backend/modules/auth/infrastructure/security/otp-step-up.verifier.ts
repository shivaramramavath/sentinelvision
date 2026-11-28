import { timingSafeEqual } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type { IStepUpVerifier } from '../../domain/interfaces/step-up-verifier.interface.js';
import { sha256Hex } from './token.js';

interface StoredOtpRecord {
  hash: string;
  attempts: number;
}

const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class OtpStepUpVerifier implements IStepUpVerifier {
  readonly method = 'otp' as const;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async verify(userId: string, code: string): Promise<boolean> {
    const key = `otp:${userId}`;
    const raw = await this.redis.get(key);
    if (!raw) {
      throw new AppException(
        'AUTH_OTP_INVALID',
        'Verification code is invalid or has expired.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const record = JSON.parse(raw) as StoredOtpRecord;
    const nextAttempts = record.attempts + 1;
    if (nextAttempts > MAX_OTP_ATTEMPTS) {
      await this.redis.del(key);
      throw new AppException(
        'AUTH_OTP_ATTEMPTS_EXCEEDED',
        'Maximum OTP verification attempts exceeded.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const candidateHash = sha256Hex(code);
    const matches =
      candidateHash.length === record.hash.length &&
      timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.hash));

    if (matches) {
      await this.redis.del(key);
      return true;
    }

    const ttl = await this.redis.ttl(key);
    const updated = JSON.stringify({
      hash: record.hash,
      attempts: nextAttempts,
    });
    if (ttl > 0) {
      await this.redis.set(key, updated, 'EX', ttl);
    } else {
      await this.redis.set(key, updated, 'EX', 300);
    }
    return false;
  }
}
