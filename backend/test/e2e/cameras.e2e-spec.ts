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
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { CAMERA_INGEST_FACTORY } from '../../modules/cameras/cameras.tokens.js';
import { CameraEntity } from '../../modules/cameras/domain/entities/camera.entity.js';
import {
  CameraStatus,
  CameraType,
} from '../../modules/cameras/domain/enums/camera.enums.js';
import type { IIngestFactory } from '../../modules/cameras/domain/interfaces/camera-ingest-factory.interface.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Cameras CRUD, Geo BBox, SecretBox, Cache & Audit (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  let ingestFactory: IIngestFactory;
  const createdEmails: string[] = [];
  const createdCameraIds: string[] = [];

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);
    await app.init();

    conn = app.get<Connection>(getConnectionToken());
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    ingestFactory = app.get<IIngestFactory>(CAMERA_INGEST_FACTORY);
  }, 30_000);

  afterAll(async () => {
    if (conn) {
      if (createdCameraIds.length > 0) {
        await conn
          .collection('cameras')
          .deleteMany({ name: { $regex: /^E2E Cam / } });
      }
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await app?.close();
    await ns.cleanup();
  }, 30_000);

  it('enforces RBAC, encrypts RTSP at rest, filters by bbox, serves cached map < 50ms p95, and reveals RTSP with step-up', async () => {
    const pw = 'StrongPassword!123';
    const pwHash = await hasher.hash(pw);
    const suffix = Date.now();
    const adminEmail = `cam-admin-${suffix}@example.com`;
    const invEmail = `cam-inv-${suffix}@example.com`;
    const viewerEmail = `cam-view-${suffix}@example.com`;
    createdEmails.push(adminEmail, invEmail, viewerEmail);

    await userRepo.create({
      email: adminEmail,
      name: 'Cam Admin',
      passwordHash: pwHash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });
    await userRepo.create({
      email: invEmail,
      name: 'Cam Investigator',
      passwordHash: pwHash,
      role: Role.Investigator,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });
    await userRepo.create({
      email: viewerEmail,
      name: 'Cam Viewer',
      passwordHash: pwHash,
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });

    const loginToken = async (email: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: pw })
        .expect(200);
      return res.body.data.accessToken as string;
    };

    const adminToken = await loginToken(adminEmail);
    const invToken = await loginToken(invEmail);
    const viewerToken = await loginToken(viewerEmail);

    const rtspPlain = 'rtsp://operator:secret@10.10.10.50:554/h264';

    // 1. Viewer cannot create cameras
    await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        type: CameraType.Cctv,
        name: `E2E Cam Denied ${suffix}`,
        lat: 17.385,
        lng: 78.4867,
        heading: 90,
        fovDeg: 90,
        rangeM: 40,
        rtspUrl: rtspPlain,
      })
      .expect(403);

    // 2. Investigator creates CCTV camera inside bbox and Mobile camera outside bbox
    const cctvRes = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${invToken}`)
      .send({
        type: CameraType.Cctv,
        name: `E2E Cam Inside ${suffix}`,
        lat: 17.385,
        lng: 78.4867,
        heading: 90,
        fovDeg: 90,
        rangeM: 40,
        rtspUrl: rtspPlain,
      })
      .expect(201);
    const cctvId = cctvRes.body.data.id as string;
    createdCameraIds.push(cctvId);

    // RTSP URL is never returned in normal DTOs
    expect(cctvRes.body.data.rtspUrl).toBeUndefined();
    expect(cctvRes.body.data.rtspUrlEncrypted).toBeUndefined();

    // Encrypted at rest in MongoDB
    const rawDoc = await conn
      .collection('cameras')
      .findOne({ name: `E2E Cam Inside ${suffix}` });
    expect(rawDoc?.rtspUrlEncrypted).toBeTypeOf('string');
    expect(rawDoc?.rtspUrlEncrypted).not.toContain(rtspPlain);
    expect((rawDoc?.rtspUrlEncrypted as string).split('.')).toHaveLength(3);

    // Mobile camera outside bbox
    const mobileRes = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${invToken}`)
      .send({
        type: CameraType.Mobile,
        name: `E2E Cam Outside ${suffix}`,
        lat: 18.5204,
        lng: 73.8567,
        heading: 180,
        fovDeg: 75,
        rangeM: 25,
      })
      .expect(201);
    const mobileId = mobileRes.body.data.id as string;
    createdCameraIds.push(mobileId);

    // CameraIngestFactory polymorphism check
    const cctvDesc = ingestFactory.for(
      new CameraEntity({
        id: cctvId,
        type: CameraType.Cctv,
        name: `E2E Cam Inside ${suffix}`,
        lat: 17.385,
        lng: 78.4867,
        heading: 90,
        fovDeg: 90,
        rangeM: 40,
        rtspUrlEncrypted: rawDoc?.rtspUrlEncrypted as string,
        clockOffsetMs: 0,
        status: CameraStatus.Registered,
        createdBy: 'inv',
        deletedAt: null,
      }),
    );
    expect(cctvDesc).toEqual({
      kind: 'rtsp-pull',
      pathName: `cctv/${cctvId}`,
      sourceUrl: rtspPlain,
    });
    const mobileDesc = ingestFactory.for(
      new CameraEntity({
        id: mobileId,
        type: CameraType.Mobile,
        name: `E2E Cam Outside ${suffix}`,
        lat: 18.5204,
        lng: 73.8567,
        heading: 180,
        fovDeg: 75,
        rangeM: 25,
        clockOffsetMs: 0,
        status: CameraStatus.Registered,
        createdBy: 'inv',
        deletedAt: null,
      }),
    );
    expect(mobileDesc).toEqual({
      kind: 'webrtc-publish',
      pathName: `mobile/${mobileId}`,
    });

    // 3. BBox query returns only the camera inside the box
    const bboxRes = await request(app.getHttpServer())
      .get('/api/v1/cameras')
      .query({ bbox: '78.40,17.30,78.55,17.45' })
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);
    const names = (bboxRes.body.data.items as Array<{ name: string }>).map(
      (c) => c.name,
    );
    expect(names).toContain(`E2E Cam Inside ${suffix}`);
    expect(names).not.toContain(`E2E Cam Outside ${suffix}`);

    // 4. Cached map list p95 < 50ms
    await request(app.getHttpServer())
      .get('/api/v1/cameras/map')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200); // prime cache

    const durations: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const start = performance.now();
      await request(app.getHttpServer())
        .get('/api/v1/cameras/map')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);
      durations.push(performance.now() - start);
    }
    durations.sort((a, b) => a - b);
    const p95 = durations[Math.floor(durations.length * 0.95)]!;
    expect(p95).toBeLessThan(50);

    // 5. Investigator cannot reveal RTSP; super_admin needs step-up
    await request(app.getHttpServer())
      .post(`/api/v1/cameras/${cctvId}/reveal-rtsp`)
      .set('Authorization', `Bearer ${invToken}`)
      .expect(403);

    const noStepUp = await request(app.getHttpServer())
      .post(`/api/v1/cameras/${cctvId}/reveal-rtsp`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);
    expect(noStepUp.body.error.code).toBe('AUTH_STEP_UP_REQUIRED');

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: pw })
      .expect(200);

    const revealed = await request(app.getHttpServer())
      .post(`/api/v1/cameras/${cctvId}/reveal-rtsp`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(revealed.body.data).toEqual({
      cameraId: cctvId,
      rtspUrl: rtspPlain,
    });

    // 6. Update & soft delete
    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/cameras/${cctvId}`)
      .set('Authorization', `Bearer ${invToken}`)
      .send({ status: CameraStatus.Disabled })
      .expect(200);
    expect(updated.body.data.status).toBe(CameraStatus.Disabled);

    await request(app.getHttpServer())
      .delete(`/api/v1/cameras/${mobileId}`)
      .set('Authorization', `Bearer ${invToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/cameras/${mobileId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(404);
  }, 30_000);
});
