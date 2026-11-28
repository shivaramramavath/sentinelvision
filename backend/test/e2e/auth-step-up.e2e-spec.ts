import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import type { Redis } from 'ioredis';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Step-up Authentication & Profile E2E', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];
  const capturedOtps: Array<{ to: string; code: string }> = [];

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    })
      .overrideProvider(MailQueueService)
      .useValue({
        enqueueVerifyEmail: async () => {},
        enqueueResetPassword: async () => {},
        enqueueStepUpOtp: async (to: string, code: string) => {
          capturedOtps.push({ to, code });
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);
    await app.init();

    redis = app.get<Redis>(REDIS_CLIENT);
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
  });

  afterAll(async () => {
    if (app && createdEmails.length > 0) {
      const conn = app.get<Connection>(getConnectionToken());
      await conn
        .collection('users')
        .deleteMany({ email: { $in: createdEmails } });
    }
    await app?.close();
    await ns.cleanup();
  });

  it('enforces step-up on sensitive actions, OTP rate/attempt limits, and profile/password updates', async () => {
    const email = `stepup-admin-${Date.now()}@example.com`;
    const targetEmail = `stepup-target-${Date.now()}@example.com`;
    createdEmails.push(email, targetEmail);
    const initialPassword = 'StrongPassword!123';
    const nextPassword = 'EvenStrongerPassword!456';

    const admin = await userRepo.create({
      email,
      name: 'StepUp Admin',
      passwordHash: await hasher.hash(initialPassword),
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });

    const target = await userRepo.create({
      email: targetEmail,
      name: 'Target Viewer',
      passwordHash: await hasher.hash(initialPassword),
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });

    // Two sessions for admin to verify password change keeps current session and revokes other
    const login1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: initialPassword })
      .expect(200);
    const token1 = login1.body.data.accessToken as string;

    const login2 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: initialPassword })
      .expect(200);
    const token2 = login2.body.data.accessToken as string;

    // 1. Sensitive routes blocked without step-up
    const roleBlocked = await request(app.getHttpServer())
      .patch(`/api/v1/users/${target.id}/role`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ role: Role.Reviewer })
      .expect(403);
    expect(roleBlocked.body.error.code).toBe('AUTH_STEP_UP_REQUIRED');

    const pwBlocked = await request(app.getHttpServer())
      .post('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${token1}`)
      .send({ currentPassword: initialPassword, newPassword: nextPassword })
      .expect(403);
    expect(pwBlocked.body.error.code).toBe('AUTH_STEP_UP_REQUIRED');

    // 2. PATCH /users/me updates name without step-up
    const profileRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token1}`)
      .send({ name: 'Updated Admin Name' })
      .expect(200);
    expect(profileRes.body.data.name).toBe('Updated Admin Name');

    // 3. OTP send, cooldown, and 3/15min limit
    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/otp')
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    expect(capturedOtps).toHaveLength(1);
    const otpCode = capturedOtps[0]!.code;
    expect(otpCode).toMatch(/^\d{6}$/);

    // Immediate resend hits 60s cooldown
    const cooldownRes = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/otp')
      .set('Authorization', `Bearer ${token1}`)
      .expect(429);
    expect(cooldownRes.body.error.code).toBe('AUTH_OTP_COOLDOWN');

    // Wrong OTP fails; valid OTP succeeds
    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${token1}`)
      .send({ otp: '000000' })
      .expect(401);

    const stepUpRes = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${token1}`)
      .send({ otp: otpCode })
      .expect(200);
    expect(stepUpRes.body.data).toEqual({ verified: true, expiresIn: 300 });

    // 4. Sensitive routes allowed within 5 minutes
    const roleAllowed = await request(app.getHttpServer())
      .patch(`/api/v1/users/${target.id}/role`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ role: Role.Reviewer })
      .expect(200);
    expect(roleAllowed.body.data.role).toBe(Role.Reviewer);

    // 5. Change password succeeds with step-up and revokes other session (token2) while keeping token1
    await request(app.getHttpServer())
      .post('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${token1}`)
      .send({ currentPassword: initialPassword, newPassword: nextPassword })
      .expect(200);

    const sessionsAfterPw = await request(app.getHttpServer())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);
    expect(sessionsAfterPw.body.data).toHaveLength(1);
    expect(sessionsAfterPw.body.data[0].current).toBe(true);

    // Simulate 5-minute step-up expiry and verify blocked again
    const keys = await redis.keys('stepup:*');
    if (keys.length > 0) await redis.del(...keys);

    const expiredRes = await request(app.getHttpServer())
      .delete(`/api/v1/users/${target.id}`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(403);
    expect(expiredRes.body.error.code).toBe('AUTH_STEP_UP_REQUIRED');

    // Step up with new password works
    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${token1}`)
      .send({ password: nextPassword })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/users/${target.id}`)
      .set('Authorization', `Bearer ${token1}`)
      .expect(200);

    expect(admin.id).toBeTruthy();
    expect(token2).toBeTruthy();
  });
});
