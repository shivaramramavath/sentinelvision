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
import { REALTIME_PUBLISHER } from '../../libs/infrastructure/websocket/index.js';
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

describe('Case Entity, Lifecycle, Audit & Realtime (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];
  const createdCaseIds: string[] = [];
  const recordedAudits: Array<{
    type: string;
    payload?: Record<string, unknown>;
  }> = [];
  const emittedSocketEvents: Array<{
    event: string;
    payload: Record<string, unknown>;
  }> = [];

  const pw = 'StrongPassword123!';
  let investigatorToken = '';
  let viewerToken = '';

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
      .overrideProvider(REALTIME_PUBLISHER)
      .useValue({
        emitToUser: async () => {},
        emitToRole: async () => {},
        emitToRoom: async () => {},
        emitToAll: async (event: string, payload: Record<string, unknown>) => {
          emittedSocketEvents.push({ event, payload });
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

    const invEmail = `${ns.prefix}_case_inv@example.com`;
    const viewerEmail = `${ns.prefix}_case_viewer@example.com`;
    createdEmails.push(invEmail, viewerEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: invEmail,
      name: 'Case Investigator',
      passwordHash: hash,
      role: Role.Investigator,
      status: UserStatus.Active,
      emailVerified: true,
      disabledAt: null,
    });
    await userRepo.create({
      email: viewerEmail,
      name: 'Case Viewer',
      passwordHash: hash,
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
      disabledAt: null,
    });

    investigatorToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: invEmail, password: pw })
        .expect(200)
    ).body.data.accessToken as string;

    viewerToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: viewerEmail, password: pw })
        .expect(200)
    ).body.data.accessToken as string;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('reference_images')
        .deleteMany({ caseId: { $in: createdCaseIds } });
      await conn
        .collection('cases')
        .deleteMany({ personName: { $regex: new RegExp(`^${ns.prefix}`) } });
      await conn
        .collection('users')
        .deleteMany({ email: { $in: createdEmails } });
    }
    if (redis) {
      await redis.flushdb();
    }
    await app?.close();
  });

  it('generates unique caseNumbers under concurrent creation', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        request(app.getHttpServer())
          .post('/api/v1/cases')
          .set('Authorization', `Bearer ${investigatorToken}`)
          .send({
            personName: `${ns.prefix}_Concurrent_${i}`,
            priority: 'normal',
          })
          .expect(201),
      ),
    );

    const numbers = results.map((r) => r.body.data.caseNumber as string);
    for (const r of results) {
      createdCaseIds.push(r.body.data.id as string);
      expect(r.body.data.status).toBe('draft');
      expect(r.body.data.caseNumber).toMatch(/^SV-\d{4}-\d{6}$/);
    }
    expect(new Set(numbers).size).toBe(5);
  }, 30_000);

  it('enforces draft activation reference check, lifecycle transitions, step-up close, reporter privacy, audit, and realtime', async () => {
    const createdRes = await request(app.getHttpServer())
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({
        personName: `${ns.prefix}_Arjun_Rao`,
        age: 14,
        gender: 'male',
        priority: 'critical',
        lastSeen: {
          placeText: 'Central Station',
          lat: 12.9716,
          lng: 77.5946,
          time: new Date().toISOString(),
        },
        reporter: {
          name: 'Meera Rao',
          phone: '+91-9876543210',
          relation: 'Mother',
        },
      })
      .expect(201);

    const caseId = createdRes.body.data.id as string;
    createdCaseIds.push(caseId);
    expect(createdRes.body.data.status).toBe('draft');
    expect(createdRes.body.data.autoVerify).toBe(true);
    expect(createdRes.body.data.allowTraining).toBe(false);

    // 1. Draft cannot be activated without an accepted/enrolled reference
    const actFail = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/activate`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(400);
    expect(actFail.body.error.code).toBe('CASE_NO_ACCEPTED_REFERENCE');

    // 2. Insert an enrolled reference image and activate
    await conn.collection('reference_images').insertOne({
      caseId,
      enrollmentStatus: 'enrolled',
      deletedAt: null,
    });

    const activated = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/activate`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(200);
    expect(activated.body.data.status).toBe('active');
    expect(activated.body.data.activatedAt).toBeDefined();

    // 3. Edit case
    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/cases/${caseId}`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ clothing: 'Blue jacket' })
      .expect(200);
    expect(updated.body.data.clothing).toBe('Blue jacket');

    // 4. Transition active -> found
    const foundRes = await request(app.getHttpServer())
      .patch(`/api/v1/cases/${caseId}/status`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ to: 'found', reason: 'Spotted at Gate 2' })
      .expect(200);
    expect(foundRes.body.data.status).toBe('found');

    // 5. Invalid transition found -> active rejected
    const invalidRes = await request(app.getHttpServer())
      .patch(`/api/v1/cases/${caseId}/status`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ to: 'active', reason: 'Invalid jump' })
      .expect(400);
    expect(invalidRes.body.error.code).toBe('CASE_INVALID_TRANSITION');

    // 6. Reporter hidden from Viewer, visible to Investigator
    const viewerGet = await request(app.getHttpServer())
      .get(`/api/v1/cases/${caseId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);
    expect(viewerGet.body.data.reporter).toBeUndefined();

    const invGet = await request(app.getHttpServer())
      .get(`/api/v1/cases/${caseId}`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(200);
    expect(invGet.body.data.reporter?.phone).toBe('+91-9876543210');

    // 7. Close requires cases:close and step-up
    await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/close`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ reason: 'Viewer cannot close' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/close`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ reason: 'No step-up yet' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ password: pw })
      .expect(200);

    const closed = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/close`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ reason: 'Reunited with family' })
      .expect(200);
    expect(closed.body.data.status).toBe('closed');
    expect(closed.body.data.closeReason).toBe('Reunited with family');
    expect(closed.body.data.closedBy).toBeDefined();

    // 8. Reopen closed -> active
    const reopened = await request(app.getHttpServer())
      .patch(`/api/v1/cases/${caseId}/reopen`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ reason: 'Follow-up investigation' })
      .expect(200);
    expect(reopened.body.data.status).toBe('active');

    await new Promise((r) => setTimeout(r, 100));
    expect(recordedAudits.some((a) => a.type === 'case.created')).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'case.updated')).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'case.activated')).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'case.status.changed')).toBe(
      true,
    );
    expect(recordedAudits.some((a) => a.type === 'case.closed')).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'case.reporter_viewed')).toBe(
      true,
    );
    expect(
      emittedSocketEvents.some(
        (e) => e.event === 'case.updated' && e.payload.caseId === caseId,
      ),
    ).toBe(true);
  }, 30_000);
});
