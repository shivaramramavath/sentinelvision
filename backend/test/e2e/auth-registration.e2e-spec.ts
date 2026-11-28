import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import type { Redis } from 'ioredis';
import mongoose, { type Connection } from 'mongoose';
import request from 'supertest';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { createUsersIndexesMigration } from '../../libs/infrastructure/database/migrations/20261128-1400-create-users-indexes.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import {
  AUTH_EVENTS,
  EmailVerified,
  PasswordChanged,
  UserRegistered,
} from '../../modules/auth/domain/events/auth.events.js';
import { UsersService } from '../../modules/users/application/services/users.service.js';
import { UserStatus } from '../../modules/users/domain/enums/user.enums.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Auth Registration, Verification & Reset (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let usersService: UsersService;
  const capturedUrls: Array<{ template: string; url: string }> = [];
  const capturedEvents: Array<{ name: string; payload: unknown }> = [];

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;

    conn = await mongoose
      .createConnection(env.MONGODB_URI, { dbName: ns.mongoDb })
      .asPromise();
    await createUsersIndexesMigration.up(conn.db!);

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    // Override Mongoose connection database name to isolated test namespace
    app = moduleRef.createNestApplication();
    configureApp(app);
    configureValidation(app);

    const emitter = app.get(EventEmitter2);
    emitter.on(AUTH_EVENTS.UserRegistered, (p: UserRegistered) =>
      capturedEvents.push({ name: AUTH_EVENTS.UserRegistered, payload: p }),
    );
    emitter.on(AUTH_EVENTS.EmailVerified, (p: EmailVerified) =>
      capturedEvents.push({ name: AUTH_EVENTS.EmailVerified, payload: p }),
    );
    emitter.on(AUTH_EVENTS.PasswordChanged, (p: PasswordChanged) =>
      capturedEvents.push({ name: AUTH_EVENTS.PasswordChanged, payload: p }),
    );

    await app.init();
    redis = app.get<Redis>(REDIS_CLIENT);
    usersService = app.get(UsersService);

    // Spy on MailQueueService enqueue methods to capture tokens without sending real Brevo mail
    const { MailQueueService } =
      await import('../../modules/mail/application/services/mail-queue.service.js');
    const mailQueue = app.get(MailQueueService);
    const origVerify = mailQueue.enqueueVerifyEmail.bind(mailQueue);
    const origReset = mailQueue.enqueueResetPassword.bind(mailQueue);
    mailQueue.enqueueVerifyEmail = async (to: string, url: string) => {
      capturedUrls.push({ template: 'verify', url });
      await origVerify(to, url);
    };
    mailQueue.enqueueResetPassword = async (to: string, url: string) => {
      capturedUrls.push({ template: 'reset', url });
      await origReset(to, url);
    };
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
    await ns.cleanup();
  });

  it('registers, prevents email enumeration, verifies once, enforces resend limit, and resets password', async () => {
    const email = `phase12-${ns.runId}@example.com`;
    const server = app.getHttpServer();

    // 1. Register
    const t0 = performance.now();
    const reg1 = await request(server).post('/api/v1/auth/register').send({
      email,
      password: 'V3ryStr0ng!Password',
      name: 'Phase12 Tester',
    });
    const regDurationMs = performance.now() - t0;
    expect(reg1.status).toBe(202);
    expect(regDurationMs).toBeLessThan(3000); // includes cold argon2id; queued mail

    // Duplicate registration returns identical 202 body
    const reg2 = await request(server).post('/api/v1/auth/register').send({
      email,
      password: 'V3ryStr0ng!Password',
      name: 'Phase12 Tester',
    });
    expect(reg2.status).toBe(202);
    expect(reg2.body.data).toEqual(reg1.body.data);

    // Verify UserRegistered emitted once
    expect(
      capturedEvents.filter((e) => e.name === AUTH_EVENTS.UserRegistered),
    ).toHaveLength(1);

    // 2. Verify email (single use)
    const verifyUrl = capturedUrls.find((u) => u.template === 'verify')?.url;
    expect(verifyUrl).toBeDefined();
    const verifyToken = new URL(verifyUrl!).searchParams.get('token')!;

    const ver1 = await request(server)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(ver1.status).toBe(200);

    // Reuse fails
    const ver2 = await request(server)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(ver2.status).toBe(400);

    // 3. Resend limit (3 per hour)
    const rlEmail = `rl-${ns.runId}@example.com`;
    for (let i = 0; i < 3; i++) {
      const r = await request(server)
        .post('/api/v1/auth/resend-verification')
        .send({ email: rlEmail });
      expect(r.status).toBe(202);
    }
    const r4 = await request(server)
      .post('/api/v1/auth/resend-verification')
      .send({ email: rlEmail });
    expect(r4.status).toBe(429);

    // 4. Forgot password (always 202) & reset password (single use)
    const forgotMissing = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: `missing-${ns.runId}@example.com` });
    const forgotReal = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email });
    expect(forgotMissing.status).toBe(202);
    expect(forgotReal.status).toBe(202);
    expect(forgotMissing.body.data).toEqual(forgotReal.body.data);

    const resetUrl = capturedUrls.find((u) => u.template === 'reset')?.url;
    expect(resetUrl).toBeDefined();
    const resetToken = new URL(resetUrl!).searchParams.get('token')!;

    const reset1 = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, password: 'N3wStr0ng!Password99' });
    expect(reset1.status).toBe(200);

    // Reuse fails
    const reset2 = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, password: 'An0therStr0ng!Pass' });
    expect(reset2.status).toBe(400);

    // Verify user status in DB and domain events
    const user = await usersService.findByEmail(email);
    expect(user?.status).toBe(UserStatus.Active);
    expect(user?.emailVerified).toBe(true);
    expect(
      capturedEvents.some((e) => e.name === AUTH_EVENTS.EmailVerified),
    ).toBe(true);
    expect(
      capturedEvents.some((e) => e.name === AUTH_EVENTS.PasswordChanged),
    ).toBe(true);

    // Clean up test user & Redis rate-limit keys
    if (user) {
      await conn.db!.collection('users').deleteOne({ email });
    }
    const keys = await redis.keys('rl:resend:*');
    if (keys.length > 0) await redis.del(...keys);
  });
});
