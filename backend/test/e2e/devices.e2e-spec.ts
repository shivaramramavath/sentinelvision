import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import { ApprovalStatus } from '../../modules/devices/domain/enums/approval-status.enum.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Mobile Realm & Device Approval Lifecycle (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];
  let verifyToken = '';

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    })
      .overrideProvider(MailQueueService)
      .useValue({
        enqueueVerifyEmail: async (_to: string, url: string) => {
          const parsed = new URL(url);
          verifyToken = parsed.searchParams.get('token') ?? '';
        },
        enqueueResetPassword: async () => {},
        enqueueStepUpOtp: async () => {},
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);
    await app.init();

    conn = app.get<Connection>(getConnectionToken());
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
  }, 30_000);

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('camera_devices')
        .deleteMany({ name: { $regex: /^E2E Phone / } });
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E Phone / } });
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await app?.close();
    await ns.cleanup();
  }, 30_000);

  it('registers mobile operator, enforces aud isolation, blocks second device, approves linked camera, and revokes sessions', async () => {
    const suffix = Date.now();
    const mobileEmail = `mob-${suffix}@example.com`;
    const adminEmail = `mob-admin-${suffix}@example.com`;
    const pw = 'StrongPassword!123';
    createdEmails.push(mobileEmail, adminEmail);

    await userRepo.create({
      email: adminEmail,
      name: 'Device Admin',
      passwordHash: await hasher.hash(pw),
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });

    // 1. Mobile register & verify
    await request(app.getHttpServer())
      .post('/api/v1/auth/mobile/register')
      .send({ name: 'Field Operator', email: mobileEmail, password: pw })
      .expect(202);
    expect(verifyToken).toBeTruthy();

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken })
      .expect(200);

    // 2. Mobile login issues aud=mobile; web admin cannot use mobile/login
    await request(app.getHttpServer())
      .post('/api/v1/auth/mobile/login')
      .send({ email: adminEmail, password: pw })
      .expect(403);

    const mobileLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/mobile/login')
      .send({ email: mobileEmail, password: pw })
      .expect(200);
    const mobileToken = mobileLogin.body.data.accessToken as string;
    expect(mobileLogin.body.data.user.role).toBe(Role.MobileOperator);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: pw })
      .expect(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    // 3. Audience isolation: web token cannot call /devices/register; mobile token cannot call /devices
    await request(app.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `E2E Phone WebFail ${suffix}` })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/devices')
      .set('Authorization', `Bearer ${mobileToken}`)
      .expect(403);

    // 4. Register first device -> pending; second device -> 409 conflict
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ name: `E2E Phone ${suffix}` })
      .expect(201);
    const deviceId = regRes.body.data.id as string;
    expect(regRes.body.data.approvalStatus).toBe(ApprovalStatus.Pending);

    await request(app.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ name: `E2E Phone Second ${suffix}` })
      .expect(409);

    // 5. Admin lists pending and approves -> creates linked mobile Camera
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/devices')
      .query({ status: ApprovalStatus.Pending })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      (listRes.body.data as Array<{ id: string }>).some(
        (d) => d.id === deviceId,
      ),
    ).toBe(true);

    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(approveRes.body.data.approvalStatus).toBe(ApprovalStatus.Approved);
    expect(approveRes.body.data.cameraId).toBeTruthy();

    const mineRes = await request(app.getHttpServer())
      .get('/api/v1/devices/mine')
      .set('Authorization', `Bearer ${mobileToken}`)
      .expect(200);
    expect(mineRes.body.data.approvalStatus).toBe(ApprovalStatus.Approved);

    // 6. Revoke logs operator out immediately
    const revokeRes = await request(app.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(revokeRes.body.data.approvalStatus).toBe(ApprovalStatus.Revoked);

    await request(app.getHttpServer())
      .get('/api/v1/devices/mine')
      .set('Authorization', `Bearer ${mobileToken}`)
      .expect(401);
  }, 30_000);
});
