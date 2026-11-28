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

describe('Topology Edges CRUD & Cache (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];
  const createdCameraIds: string[] = [];
  const recordedAudits: Array<{
    type: string;
    payload?: Record<string, unknown>;
  }> = [];

  const pw = 'StrongPassword123!';
  let adminToken = '';
  let viewerToken = '';
  let camA = '';
  let camB = '';
  let edgeId = '';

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

    const adminEmail = `${ns.prefix}_topo_admin@example.com`;
    const viewerEmail = `${ns.prefix}_topo_viewer@example.com`;
    createdEmails.push(adminEmail, viewerEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: adminEmail,
      name: 'Topo Admin',
      passwordHash: hash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
      disabledAt: null,
    });
    await userRepo.create({
      email: viewerEmail,
      name: 'Topo Viewer',
      passwordHash: hash,
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
      disabledAt: null,
    });

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: pw })
      .expect(200);
    adminToken = adminLogin.body.data.accessToken as string;

    const viewerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: viewerEmail, password: pw })
      .expect(200);
    viewerToken = viewerLogin.body.data.accessToken as string;

    const resA = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `${ns.prefix}_Gate_A`,
        lat: 12.9716,
        lng: 77.5946,
        heading: 90,
        fovDeg: 90,
        rangeM: 40,
        rtspUrl: 'rtsp://127.0.0.1:8554/gate-a',
      })
      .expect(201);
    camA = resA.body.data.id as string;

    const resB = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `${ns.prefix}_Gate_B`,
        lat: 12.9726,
        lng: 77.5956,
        heading: 180,
        fovDeg: 90,
        rangeM: 40,
        rtspUrl: 'rtsp://127.0.0.1:8554/gate-b',
      })
      .expect(201);
    camB = resB.body.data.id as string;

    createdCameraIds.push(camA, camB);
  });

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('topology_edges')
        .deleteMany({ fromCamera: { $in: createdCameraIds } });
      await conn
        .collection('cameras')
        .deleteMany({
          name: { $in: [`${ns.prefix}_Gate_A`, `${ns.prefix}_Gate_B`] },
        });
      await conn
        .collection('users')
        .deleteMany({ email: { $in: createdEmails } });
    }
    if (redis) {
      await redis.flushdb();
    }
    await app?.close();
  });

  it('forbids viewer from creating edges', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        fromCamera: camA,
        toCamera: camB,
        minTravelSec: 5,
        maxTravelSec: 20,
      })
      .expect(403);
  });

  it('rejects self-edge and invalid travel bounds', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fromCamera: camA,
        toCamera: camA,
        minTravelSec: 5,
        maxTravelSec: 20,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fromCamera: camA,
        toCamera: camB,
        minTravelSec: 30,
        maxTravelSec: 10,
      })
      .expect(400);
  });

  it('upserts, lists, updates, and deletes topology edges', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fromCamera: camA,
        toCamera: camB,
        minTravelSec: 5,
        maxTravelSec: 20,
      })
      .expect(201);

    edgeId = created.body.data.id as string;
    expect(created.body.data.fromCamera).toBe(camA);
    expect(created.body.data.toCamera).toBe(camB);

    // Upsert same pair updates travel bounds instead of duplicating
    const upserted = await request(app.getHttpServer())
      .post('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fromCamera: camA,
        toCamera: camB,
        minTravelSec: 8,
        maxTravelSec: 25,
      })
      .expect(201);

    expect(upserted.body.data.id).toBe(edgeId);
    expect(upserted.body.data.minTravelSec).toBe(8);
    expect(upserted.body.data.maxTravelSec).toBe(25);

    // Viewer can read edges
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);

    const found = (listRes.body.data as Array<{ id: string }>).find(
      (e) => e.id === edgeId,
    );
    expect(found).toBeDefined();

    // Patch updates edge
    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/topology/edges/${edgeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ minTravelSec: 10, maxTravelSec: 30 })
      .expect(200);

    expect(patched.body.data.minTravelSec).toBe(10);
    expect(patched.body.data.maxTravelSec).toBe(30);

    // Delete removes edge
    await request(app.getHttpServer())
      .delete(`/api/v1/topology/edges/${edgeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const listAfterDelete = await request(app.getHttpServer())
      .get('/api/v1/topology/edges')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);

    const foundAfterDelete = (
      listAfterDelete.body.data as Array<{ id: string }>
    ).find((e) => e.id === edgeId);
    expect(foundAfterDelete).toBeUndefined();

    expect(
      recordedAudits.some((a) => a.type === 'topology.edge.upserted'),
    ).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'topology.edge.deleted')).toBe(
      true,
    );
  });
});
