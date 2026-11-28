import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { Redis } from 'ioredis';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import { AUDIT_WRITER } from '../../modules/audit/audit.tokens.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Clock Synchronisation & Manual Offset Override (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];
  const recordedAudits: Array<{
    type: string;
    payload?: Record<string, unknown>;
  }> = [];

  const pw = 'StrongPassword123!';
  let adminToken = '';
  let mobileToken = '';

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
        enqueueStepUpOtp: async () => {},
      })
      .overrideProvider(AUDIT_WRITER)
      .useValue({
        record: async (entry: {
          type: string;
          payload?: Record<string, unknown>;
        }) => {
          recordedAudits.push(entry);
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);
    await app.init();

    conn = app.get<Connection>(getConnectionToken());
    redis = app.get<Redis>(REDIS_CLIENT);
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);

    const adminEmail = `${ns.prefix}_clk_admin@example.com`;
    const mobEmail = `${ns.prefix}_clk_mob@example.com`;
    createdEmails.push(adminEmail, mobEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: adminEmail,
      name: 'CLK Admin',
      passwordHash: hash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
    });
    await userRepo.create({
      email: mobEmail,
      name: 'CLK Mobile',
      passwordHash: hash,
      role: Role.MobileOperator,
      status: UserStatus.Active,
      emailVerified: true,
    });

    adminToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: adminEmail, password: pw })
        .expect(200)
    ).body.data.accessToken;

    mobileToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/mobile/login')
        .send({ email: mobEmail, password: pw })
        .expect(200)
    ).body.data.accessToken;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('camera_devices')
        .deleteMany({ name: { $regex: /^E2E CLK / } });
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E CLK / } });
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await app?.close();
    await ns.cleanup();
  }, 30_000);

  it('corrects a skewed phone clock within 100ms, rejects RTT > 800ms outliers, stores median of 5, and audits manual CCTV override with step-up', async () => {
    // 1. Register & approve mobile device -> mobile camera
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ name: `E2E CLK Device ${Date.now()}` })
      .expect(201);
    const deviceId = regRes.body.data.id as string;

    const appRes = await request(app.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);
    const mobileCamId = appRes.body.data.cameraId as string;

    // 2. Simulate phone clock running 5000ms behind server
    const skewMs = 5000;
    const t0 = Date.now() - skewMs;
    const syncRes = await request(app.getHttpServer())
      .post('/api/v1/time/sync')
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ t0 })
      .expect(200);
    const t3 = Date.now() - skewMs;
    const { t1, t2 } = syncRes.body.data as { t1: number; t2: number };
    const theta = Math.round((t1 - t0 + (t2 - t3)) / 2);
    const rtt = Math.max(0, t3 - t0 - (t2 - t1));
    expect(Math.abs(theta - skewMs)).toBeLessThan(100);

    await request(app.getHttpServer())
      .post(`/api/v1/cameras/${mobileCamId}/clock-offset`)
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ theta, rtt })
      .expect(200);

    // 3. Submit 4 more valid samples + 1 high-RTT outlier (>800ms)
    for (const s of [
      { theta: 4950, rtt: 20 },
      { theta: 5010, rtt: 25 },
      { theta: 4990, rtt: 15 },
      { theta: 5020, rtt: 30 },
    ]) {
      await request(app.getHttpServer())
        .post(`/api/v1/cameras/${mobileCamId}/clock-offset`)
        .set('Authorization', `Bearer ${mobileToken}`)
        .send(s)
        .expect(200);
    }

    const afterOutlier = await request(app.getHttpServer())
      .post(`/api/v1/cameras/${mobileCamId}/clock-offset`)
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ theta: 99999, rtt: 1200 })
      .expect(200);
    expect(
      Math.abs((afterOutlier.body.data.clockOffsetMs as number) - skewMs),
    ).toBeLessThan(100);
    expect(afterOutlier.body.data.clockOffsetSource).toBe('auto');

    const ctxRaw = await redis.hget('ctx:cameras', mobileCamId);
    expect(ctxRaw).toBeTruthy();
    expect(
      Math.abs(JSON.parse(ctxRaw as string).clockOffsetMs - skewMs),
    ).toBeLessThan(100);

    // 4. Manual CCTV offset requires step-up and writes an audit entry
    const cctvRes = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `E2E CLK CCTV ${Date.now()}`,
        lat: 12.97,
        lng: 77.59,
        heading: 0,
        fovDeg: 60,
        rangeM: 40,
        rtspUrl: 'rtsp://127.0.0.1:8554/fake_clk',
      })
      .expect(201);
    const cctvId = cctvRes.body.data.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/cameras/${cctvId}/clock-offset`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ offsetMs: -250, reason: 'Site NTP calibration' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: pw })
      .expect(200);

    const manualRes = await request(app.getHttpServer())
      .patch(`/api/v1/cameras/${cctvId}/clock-offset`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ offsetMs: -250, reason: 'Site NTP calibration' })
      .expect(200);
    expect(manualRes.body.data.clockOffsetMs).toBe(-250);
    expect(manualRes.body.data.clockOffsetSource).toBe('manual');

    await new Promise((r) => setTimeout(r, 100));
    expect(
      recordedAudits.some(
        (a) =>
          a.type === 'camera.clock_offset_set' && a.payload?.offsetMs === -250,
      ),
    ).toBe(true);
  });
});
