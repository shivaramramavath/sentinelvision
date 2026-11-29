import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { Redis } from 'ioredis';
import { Types, type Connection } from 'mongoose';
import sharp from 'sharp';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../libs/infrastructure/ml/ml-client.interface.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../libs/infrastructure/storage/media-storage.interface.js';
import { AUDIT_WRITER } from '../../modules/audit/audit.tokens.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import { SyncWatchlistUseCase } from '../../modules/watchlist/application/use-cases/sync-watchlist.use-case.js';
import { WATCHLIST_CACHE_KEY } from '../../modules/watchlist/watchlist.tokens.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Watchlist Sync, Cleanup & ML Client (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  let syncWatchlist: SyncWatchlistUseCase;

  const createdEmails: string[] = [];
  let caseId = '';
  let refId = '';
  const deletedCases: string[] = [];
  const deletedRefs: string[] = [];

  const pw = 'StrongPassword123!';
  let investigatorToken = '';

  const mockStorage: IMediaStorage = {
    async upload(data, opts) {
      return {
        publicId: `${opts.folder}/wl_${Date.now()}`,
        url: 'https://res.cloudinary.com/demo/image/authenticated/wl.jpg',
        bytes: data.byteLength,
      };
    },
    async delete() {},
    signedUrl(publicId, ttlSec) {
      return `https://res.cloudinary.com/demo/image/authenticated/${publicId}.jpg?exp=${ttlSec}`;
    },
  };

  const mockMl: IMlClient = {
    async enroll(req) {
      return {
        status: 'enrolled',
        modalities: ['face', 'reid'],
        poseBin: 'frontal',
        quality: 0.9,
        modelVersion: 'arcface-w600k-r50@1:512',
        vectorIds: [`${req.referenceId}:face`, `${req.referenceId}:reid`],
        rejectReason: null,
      };
    },
    async embedReid() {
      return new Array(512).fill(0);
    },
    async match() {
      return [];
    },
    async deleteByCase(id) {
      deletedCases.push(id);
    },
    async deleteByReference(id) {
      deletedRefs.push(id);
    },
  };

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
      .useValue({ record: async () => {} })
      .overrideProvider(MEDIA_STORAGE)
      .useValue(mockStorage)
      .overrideProvider(ML_CLIENT)
      .useValue(mockMl)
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
    syncWatchlist = app.get<SyncWatchlistUseCase>(SyncWatchlistUseCase);

    const invEmail = `${ns.prefix}_wl_inv@example.com`;
    createdEmails.push(invEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: invEmail,
      name: 'Watchlist Investigator',
      passwordHash: hash,
      role: Role.Investigator,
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
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      if (caseId) {
        await conn.collection('reference_images').deleteMany({ caseId });
      }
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

  it('refreshes cache:watchlist on activate and cleans up vectors on reference delete and case close', async () => {
    const caseRes = await request(app.getHttpServer())
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ personName: `${ns.prefix}_WL_Person`, priority: 'critical' })
      .expect(201);
    caseId = caseRes.body.data.id as string;

    const img = await sharp({
      create: {
        width: 240,
        height: 240,
        channels: 3,
        background: { r: 90, g: 90, b: 90 },
      },
    })
      .jpeg()
      .toBuffer();

    const upRes = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('files', img, 'ref.jpg')
      .expect(201);
    refId = upRes.body.data[0].id as string;

    await conn
      .collection('reference_images')
      .updateOne(
        { _id: new Types.ObjectId(refId) },
        { $set: { enrollmentStatus: 'enrolled' } },
      );

    await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/activate`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(200);

    await new Promise((r) => setTimeout(r, 100));
    const cachedRaw = await redis.get(WATCHLIST_CACHE_KEY);
    expect(cachedRaw).toBeTruthy();
    const cached = JSON.parse(cachedRaw as string) as Array<{ caseId: string }>;
    expect(cached.some((c) => c.caseId === caseId)).toBe(true);

    // Execute watchlist cleanup for reference & case directly (simulating worker consumption)
    await syncWatchlist.execute({
      action: 'delete_reference',
      referenceId: refId,
    });
    expect(deletedRefs).toContain(refId);

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ password: pw })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/close`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ reason: 'Case closed' })
      .expect(200);

    await syncWatchlist.execute({ action: 'delete_case', caseId });
    expect(deletedCases).toContain(caseId);

    const afterCloseRaw = await redis.get(WATCHLIST_CACHE_KEY);
    const afterClose = JSON.parse(afterCloseRaw as string) as Array<{
      caseId: string;
    }>;
    expect(afterClose.some((c) => c.caseId === caseId)).toBe(false);
  }, 30_000);
});
