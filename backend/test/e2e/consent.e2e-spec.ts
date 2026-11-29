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
import { EVENT_PUBLISHER } from '../../libs/infrastructure/messaging/kafka/event-publisher.interface.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import { REALTIME_PUBLISHER } from '../../libs/infrastructure/websocket/index.js';
import { AUDIT_WRITER } from '../../modules/audit/audit.tokens.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import { STREAM_SERVER } from '../../modules/stream/stream.tokens.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Camera Consent, Enforcement & Discovery (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;

  const createdEmails: string[] = [];
  let cameraId = '';
  const disabledAiCameras: string[] = [];
  const provisionedAiFlags: Array<{ id: string; aiEnabled?: boolean }> = [];
  const publishedKafka: Array<{ topic: string; value: unknown }> = [];
  const recordedAudits: Array<{ type: string; subjectId?: string }> = [];

  const pw = 'StrongPassword123!';
  let adminToken = '';
  let serviceToken = '';

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);
    serviceToken = env.ML_SERVICE_TOKEN;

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
        record: async (entry: { type: string; subjectId?: string }) => {
          recordedAudits.push(entry);
        },
      })
      .overrideProvider(EVENT_PUBLISHER)
      .useValue({
        publish: async (topic: string, _key: string, payload: unknown) => {
          publishedKafka.push({ topic, value: payload });
        },
      })
      .overrideProvider(REALTIME_PUBLISHER)
      .useValue({
        emitToUser: async () => {},
        emitToRole: async () => {},
        emitToRoom: async () => {},
        emitToAll: async () => {},
      })
      .overrideProvider(STREAM_SERVER)
      .useValue({
        ensureCameraPaths: async (input: {
          id: string;
          aiEnabled?: boolean;
        }) => {
          provisionedAiFlags.push({ id: input.id, aiEnabled: input.aiEnabled });
          return {
            ingest: `cam_${input.id}`,
            preview: `cam_${input.id}_preview`,
            ai: `cam_${input.id}_ai`,
          };
        },
        removeCameraPaths: async () => {},
        disableAiPath: async (id: string) => {
          disabledAiCameras.push(id);
        },
        kickPublisher: async () => {},
        getPathStatus: async () => ({
          ready: false,
          readers: 0,
          bytesReceived: 0,
        }),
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

    const adminEmail = `${ns.prefix}_con_admin@example.com`;
    createdEmails.push(adminEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: adminEmail,
      name: 'Consent Admin',
      passwordHash: hash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
      disabledAt: null,
    });

    adminToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: adminEmail, password: pw })
        .expect(200)
    ).body.data.accessToken as string;

    const camRes = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `${ns.prefix}_Consent_Cam`,
        lat: 12.9716,
        lng: 77.5946,
        heading: 90,
        fovDeg: 90,
        rangeM: 40,
        rtspUrl: 'rtsp://127.0.0.1:8554/consent-cam',
      })
      .expect(201);
    cameraId = camRes.body.data.id as string;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn.collection('consent_records').deleteMany({ cameraId });
      await conn
        .collection('cameras')
        .deleteMany({ name: `${ns.prefix}_Consent_Cam` });
      await conn
        .collection('users')
        .deleteMany({ email: { $in: createdEmails } });
    }
    if (redis) {
      await redis.flushdb();
    }
    await app?.close();
  });

  it('excludes cameras without valid consent from active AI discovery and stops AI on revoke', async () => {
    // 1. Without consent, camera is NOT in /internal/cameras/active
    const beforeRes = await request(app.getHttpServer())
      .get('/api/v1/internal/cameras/active')
      .set('x-service-token', serviceToken)
      .expect(200);
    expect(
      (beforeRes.body.data as Array<{ id: string }>).some(
        (c) => c.id === cameraId,
      ),
    ).toBe(false);

    // 2. Step-up required for creating consent
    await request(app.getHttpServer())
      .post(`/api/v1/cameras/${cameraId}/consent`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        authorisationRef: 'AUTH-1',
        owner: 'Metro Authority',
        legalBasis: 'Statutory public safety',
        validFrom: new Date(Date.now() - 86_400_000).toISOString(),
        validTo: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        signageConfirmed: true,
      })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: pw })
      .expect(200);

    // 3. Create valid consent -> camera appears in /internal/cameras/active
    const created = await request(app.getHttpServer())
      .post(`/api/v1/cameras/${cameraId}/consent`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        authorisationRef: 'AUTH-1',
        owner: 'Metro Authority',
        legalBasis: 'Statutory public safety',
        validFrom: new Date(Date.now() - 86_400_000).toISOString(),
        validTo: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        signageConfirmed: true,
      })
      .expect(201);
    expect(created.body.data.state).toBe('valid');
    expect(created.body.data.aiEligible).toBe(true);

    const activeRes = await request(app.getHttpServer())
      .get('/api/v1/internal/cameras/active')
      .set('x-service-token', serviceToken)
      .expect(200);
    expect(
      (activeRes.body.data as Array<{ id: string }>).some(
        (c) => c.id === cameraId,
      ),
    ).toBe(true);

    // 4. Revoke consent -> immediately excluded from /internal/cameras/active, AI path disabled, Kafka OFFLINE emitted
    const revoked = await request(app.getHttpServer())
      .patch(`/api/v1/cameras/${cameraId}/consent/revoke`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Site maintenance' })
      .expect(200);
    expect(revoked.body.data.state).toBe('revoked');
    expect(revoked.body.data.aiEligible).toBe(false);

    const afterRevoke = await request(app.getHttpServer())
      .get('/api/v1/internal/cameras/active')
      .set('x-service-token', serviceToken)
      .expect(200);
    expect(
      (afterRevoke.body.data as Array<{ id: string }>).some(
        (c) => c.id === cameraId,
      ),
    ).toBe(false);

    await new Promise((r) => setTimeout(r, 150));
    expect(disabledAiCameras).toContain(cameraId);
    expect(
      publishedKafka.some(
        (k) =>
          k.topic === 'camera.events' &&
          (k.value as { cameraId?: string; eventType?: string }).cameraId ===
            cameraId &&
          (k.value as { eventType?: string }).eventType === 'OFFLINE',
      ),
    ).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'consent.created')).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'consent.revoked')).toBe(true);
  }, 30_000);
});
