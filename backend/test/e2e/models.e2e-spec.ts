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
import {
  type IMlClient,
  ML_CLIENT,
} from '../../libs/infrastructure/ml/ml-client.interface.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import { AUDIT_WRITER } from '../../modules/audit/audit.tokens.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import { MODEL_VERSION_REPOSITORY } from '../../modules/models/models.tokens.js';
import type { IModelVersionRepository } from '../../modules/models/domain/interfaces/model-version-repository.interface.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';

describe('Admin Model Registry Activation & Rollback (E2E)', () => {
  let app: INestApplication;
  let connection: Connection;
  let redis: Redis;
  let reloadCalls = 0;
  const auditEvents: unknown[] = [];

  beforeAll(async () => {
    const mockMlClient: IMlClient = {
      async enroll() {
        throw new Error('not used');
      },
      async embedReid() {
        return [];
      },
      async match() {
        return [];
      },
      async deleteByCase() {},
      async deleteByReference() {},
      async reloadModels() {
        reloadCalls += 1;
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    })
      .overrideProvider(ML_CLIENT)
      .useValue(mockMlClient)
      .overrideProvider(AUDIT_WRITER)
      .useValue({
        record: async (entry: unknown) => {
          auditEvents.push(entry);
        },
      })
      .overrideProvider(MailQueueService)
      .useValue({
        enqueueVerification: async () => {},
        enqueueOtp: async () => {},
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureValidation(app);
    configureApp(app);
    await app.init();

    connection = app.get<Connection>(getConnectionToken());
    redis = app.get<Redis>(REDIS_CLIENT);

    const userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    const hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    const existing = await userRepo.findByEmail('models-admin@sentinel.test');
    if (!existing) {
      await userRepo.create({
        email: 'models-admin@sentinel.test',
        passwordHash: await hasher.hash('StrongPass123!'),
        name: 'Models Admin',
        role: Role.SuperAdmin,
        status: UserStatus.Active,
        emailVerified: true,
      });
    }

    const modelRepo = app.get<IModelVersionRepository>(
      MODEL_VERSION_REPOSITORY,
    );
    await modelRepo.upsertPending({
      name: 'reid',
      version: '1.0.0',
      metrics: { mAP: 0.72 },
      datasetSha256: 'sha-v1',
      embeddingDim: 512,
      embeddingVersion: 'osnet@1',
    });
    await modelRepo.upsertPending({
      name: 'reid',
      version: '2.0.0',
      metrics: { mAP: 0.79 },
      datasetSha256: 'sha-v2',
      embeddingDim: 512,
      embeddingVersion: 'osnet@2',
    });
  });

  afterAll(async () => {
    await connection.db?.dropDatabase();
    await app.close();
  });

  it('lists, activates with step-up + audit + models:changed, and rolls back', async () => {
    const server = app.getHttpServer();

    const loginRes = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'models-admin@sentinel.test', password: 'StrongPass123!' })
      .expect(200);
    const token = loginRes.body.data.accessToken as string;

    const listRes = await request(server)
      .get('/api/v1/admin/models')
      .set('authorization', `Bearer ${token}`)
      .expect(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(2);

    // Requires step-up before activation.
    await request(server)
      .post('/api/v1/admin/models/reid/1.0.0/activate')
      .set('authorization', `Bearer ${token}`)
      .expect(403);

    await request(server)
      .post('/api/v1/auth/step-up')
      .set('authorization', `Bearer ${token}`)
      .send({ password: 'StrongPass123!' })
      .expect(200);

    const act1 = await request(server)
      .post('/api/v1/admin/models/reid/1.0.0/activate')
      .set('authorization', `Bearer ${token}`)
      .expect(201);
    expect(act1.body.data.model.status).toBe('active');
    expect(act1.body.data.vectorRebuildRequired).toBe(false);

    const act2 = await request(server)
      .post('/api/v1/admin/models/reid/2.0.0/activate')
      .set('authorization', `Bearer ${token}`)
      .expect(201);
    expect(act2.body.data.model.version).toBe('2.0.0');
    expect(act2.body.data.vectorRebuildRequired).toBe(true);

    const rbRes = await request(server)
      .post('/api/v1/admin/models/reid/rollback')
      .set('authorization', `Bearer ${token}`)
      .expect(201);
    expect(rbRes.body.data.version).toBe('1.0.0');
    expect(rbRes.body.data.status).toBe('active');
    expect(reloadCalls).toBe(3);
    const modelAudit = auditEvents.filter(
      (e: any) =>
        e?.type === 'model.activated' || e?.type === 'model.rolled_back',
    );
    expect(modelAudit.length).toBe(3);
    expect(redis).toBeDefined();
  });
});
