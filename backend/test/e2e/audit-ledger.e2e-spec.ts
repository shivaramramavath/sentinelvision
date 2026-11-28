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
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../libs/infrastructure/messaging/queue/queue-names.js';
import type { Queue } from 'bullmq';
import { AuditService } from '../../modules/audit/application/services/audit.service.js';
import { AuditEventType } from '../../modules/audit/domain/enums/audit-event-type.enum.js';
import { AuditQueueModule } from '../../modules/audit/infrastructure/messaging/audit-queue.module.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Audit Ledger Hash Chain (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let auditService: AuditService;
  let auditQueue: Queue;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule, AuditQueueModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);
    await app.init();

    conn = app.get<Connection>(getConnectionToken());
    auditService = app.get(AuditService);
    auditQueue = app.get<Queue>(getQueueToken(QUEUE_NAMES.audit));
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);

    // Ensure clean audit_ledger for deterministic seq=1..200 verification
    await conn.collection('audit_ledger').deleteMany({});
  }, 30_000);

  afterAll(async () => {
    if (conn) {
      await conn.collection('audit_ledger').deleteMany({});
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await app?.close();
    await ns.cleanup();
  }, 30_000);

  async function waitForQueueDrain(expectedTotal: number) {
    const deadline = Date.now() + 90_000;
    while (Date.now() < deadline) {
      const count = await conn.collection('audit_ledger').countDocuments();
      const counts = await auditQueue.getJobCounts(
        'waiting',
        'active',
        'delayed',
      );
      if (
        count >= expectedTotal &&
        counts.waiting === 0 &&
        counts.active === 0
      ) {
        return;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out waiting for ${expectedTotal} audit entries`);
  }

  it('writes 200 concurrent entries with no gaps, records auth events, and detects row edit/delete tampering', async () => {
    const adminEmail = `audit-admin-${Date.now()}@example.com`;
    const viewerEmail = `audit-viewer-${Date.now()}@example.com`;
    createdEmails.push(adminEmail, viewerEmail);
    const password = 'StrongPassword!123';
    const passwordHash = await hasher.hash(password);

    await userRepo.create({
      email: adminEmail,
      name: 'Audit Admin',
      passwordHash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });
    await userRepo.create({
      email: viewerEmail,
      name: 'Audit Viewer',
      passwordHash,
      role: Role.Viewer,
      status: UserStatus.Active,
      emailVerified: true,
      providers: [],
    });

    // 1. Auth actions produce audit entries via AuditListener
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password })
      .expect(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    const viewerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: viewerEmail, password })
      .expect(200);
    const viewerToken = viewerLogin.body.data.accessToken as string;

    // 2. Non-admin denied access to /admin/audit
    await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(403);

    // 3. Fire 200 concurrent audit writes
    await Promise.all(
      Array.from({ length: 200 }, (_, i) =>
        auditService.record({
          type: AuditEventType.EvidenceAccessed,
          actorId: 'bulk-actor',
          subjectType: 'evidence',
          subjectId: `ev-${i + 1}`,
          payload: { index: i + 1 },
        }),
      ),
    );

    await waitForQueueDrain(202);

    // 4. Verify chain has zero gaps or forks
    const verifyOk = await request(app.getHttpServer())
      .get('/api/v1/admin/audit/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(verifyOk.body.data).toEqual({
      ok: true,
      checked: expect.any(Number),
    });
    expect(verifyOk.body.data.checked).toBeGreaterThanOrEqual(202);

    // 5. Search returns auth.login.succeeded entries
    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit')
      .query({ type: AuditEventType.LoginSucceeded, limit: 10 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchRes.body.data.total).toBeGreaterThanOrEqual(2);

    // 6. Tamper test A: edit row at seq 42
    const original42 = await conn
      .collection('audit_ledger')
      .findOne({ seq: 42 });
    await conn
      .collection('audit_ledger')
      .updateOne({ seq: 42 }, { $set: { payload: { tampered: true } } });

    const verifyEdit = await request(app.getHttpServer())
      .get('/api/v1/admin/audit/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(verifyEdit.body.data).toMatchObject({
      ok: false,
      firstBadSeq: 42,
      reason: 'hash',
    });

    // Restore row 42
    await conn
      .collection('audit_ledger')
      .updateOne({ seq: 42 }, { $set: { payload: original42!.payload } });

    // 7. Tamper test B: delete row at seq 100
    await conn.collection('audit_ledger').deleteOne({ seq: 100 });
    const verifyDelete = await request(app.getHttpServer())
      .get('/api/v1/admin/audit/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(verifyDelete.body.data).toMatchObject({
      ok: false,
      firstBadSeq: 100,
      reason: 'gap',
    });
  }, 120_000);
});
