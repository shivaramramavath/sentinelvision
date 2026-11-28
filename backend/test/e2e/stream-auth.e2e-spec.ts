import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { APP_CONFIG } from '../../libs/configuration/configuration.module.js';
import {
  loadEnv,
  type AppConfig,
} from '../../libs/configuration/env.schema.js';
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

describe('Stream Viewer & AI Reader Auth (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  let serviceToken = '';
  const createdEmails: string[] = [];

  let adminToken = '';
  let viewerToken = '';
  let mobileToken = '';
  let camAId = '';
  let camBId = '';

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
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);
    await app.init();

    conn = app.get<Connection>(getConnectionToken());
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    serviceToken = app.get<AppConfig>(APP_CONFIG).STREAM_SERVICE_TOKEN;

    const pw = 'StrongPassword123!';
    const adminEmail = `${ns.prefix}_sa_admin@example.com`;
    const viewerEmail = `${ns.prefix}_sa_viewer@example.com`;
    const mobileEmail = `${ns.prefix}_sa_mobile@example.com`;
    createdEmails.push(adminEmail, viewerEmail, mobileEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: adminEmail,
      name: 'Stream Auth Admin',
      passwordHash: hash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
    });
    await userRepo.create({
      email: viewerEmail,
      name: 'Stream Auth Viewer',
      passwordHash: hash,
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
    });
    await userRepo.create({
      email: mobileEmail,
      name: 'Stream Auth Mobile',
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

    viewerToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: viewerEmail, password: pw })
        .expect(200)
    ).body.data.accessToken;

    mobileToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/mobile/login')
        .send({ email: mobileEmail, password: pw })
        .expect(200)
    ).body.data.accessToken;

    const camA = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `E2E Auth Cam A ${Date.now()}`,
        lat: 12.97,
        lng: 77.59,
        heading: 0,
        fovDeg: 60,
        rangeM: 40,
        rtspUrl: 'rtsp://127.0.0.1:8554/fake_a',
      })
      .expect(201);
    camAId = camA.body.data.id;

    const camB = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `E2E Auth Cam B ${Date.now()}`,
        lat: 12.98,
        lng: 77.6,
        heading: 90,
        fovDeg: 60,
        rangeM: 40,
        rtspUrl: 'rtsp://127.0.0.1:8554/fake_b',
      })
      .expect(201);
    camBId = camB.body.data.id;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E Auth Cam / } });
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await app?.close();
    await ns.cleanup();
  }, 30_000);

  it('issues scoped view tokens for cameras:read and enforces camera isolation in MediaMTX auth hook', async () => {
    // mobile_operator lacks cameras:read and web aud -> 403
    await request(app.getHttpServer())
      .post(`/api/v1/cameras/${camAId}/view-token`)
      .set('Authorization', `Bearer ${mobileToken}`)
      .expect(403);

    // viewer has cameras:read -> 200 with token, whepUrl, expiresAt
    const vtRes = await request(app.getHttpServer())
      .post(`/api/v1/cameras/${camAId}/view-token`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);

    const { token, whepUrl, expiresAt } = vtRes.body.data as {
      token: string;
      whepUrl: string;
      expiresAt: string;
    };
    expect(token).toBeTruthy();
    expect(whepUrl).toContain(`cam_${camAId}_preview/whep`);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());

    // Allowed: read on cam_A_preview with camA view token
    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'read',
        path: `cam_${camAId}_preview`,
        protocol: 'webrtc',
        password: token,
      })
      .expect(200);

    // Denied: token for camera A cannot view camera B
    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'read',
        path: `cam_${camBId}_preview`,
        protocol: 'webrtc',
        password: token,
      })
      .expect(401);

    // Denied: viewer token cannot read AI path or publish
    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'read',
        path: `cam_${camAId}_ai`,
        protocol: 'rtsp',
        password: token,
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'publish',
        path: `cam_${camAId}_preview`,
        protocol: 'rtsp',
        password: token,
      })
      .expect(401);
  });

  it('allows AI reader on cam_{id}_ai only with STREAM_SERVICE_TOKEN', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '172.18.0.10',
        action: 'read',
        path: `cam_${camAId}_ai`,
        protocol: 'rtsp',
        query: `token=${encodeURIComponent(serviceToken)}`,
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '172.18.0.10',
        action: 'read',
        path: `cam_${camAId}_ai`,
        protocol: 'rtsp',
        query: 'token=wrong-service-token',
      })
      .expect(401);
  });
});
