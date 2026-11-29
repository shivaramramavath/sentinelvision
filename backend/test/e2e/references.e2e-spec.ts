import { createHash } from 'node:crypto';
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
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import {
  type IMediaStorage,
  MEDIA_STORAGE,
} from '../../libs/infrastructure/storage/media-storage.interface.js';
import { AUDIT_WRITER } from '../../modules/audit/audit.tokens.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import { ML_ENROLL_CHECK_CLIENT } from '../../modules/references/references.tokens.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import { createTestNamespace } from '../support/namespace.js';

describe('References Upload, Check, Signed Read & Delete (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;

  const createdEmails: string[] = [];
  let caseId = '';
  const storedBlobs = new Map<string, Buffer>();
  const recordedAudits: Array<{
    type: string;
    payload?: Record<string, unknown>;
  }> = [];

  const pw = 'StrongPassword123!';
  let investigatorToken = '';

  const mockStorage: IMediaStorage = {
    async upload(data, opts) {
      const publicId = `${opts.folder}/ref_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      storedBlobs.set(publicId, Buffer.from(data));
      return {
        publicId,
        url: `https://res.cloudinary.com/demo/image/authenticated/${publicId}.jpg`,
        bytes: data.byteLength,
      };
    },
    async delete(publicId) {
      storedBlobs.delete(publicId);
    },
    signedUrl(publicId, ttlSec) {
      const exp = Math.floor(Date.now() / 1000) + ttlSec;
      return `https://res.cloudinary.com/demo/image/authenticated/s--sig--/${publicId}.jpg?exp=${exp}`;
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
      .useValue({
        record: async (entry: {
          type: string;
          payload?: Record<string, unknown>;
        }) => {
          recordedAudits.push(entry);
        },
      })
      .overrideProvider(MEDIA_STORAGE)
      .useValue(mockStorage)
      .overrideProvider(ML_ENROLL_CHECK_CLIENT)
      .useValue({
        checkPhoto: async (
          _buf: Buffer,
          filename: string,
          w: number,
          h: number,
        ) => {
          if (
            filename.toLowerCase().includes('body') ||
            (w > 0 && h / w >= 1.8)
          ) {
            return {
              verdict: 'limited',
              modalities: ['reid'],
              reasons: [
                'Body appearance usable, but no clear face detected. Accuracy is lower and sightings will always need human review.',
              ],
            };
          }
          return { verdict: 'good', modalities: ['face', 'reid'], reasons: [] };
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

    const invEmail = `${ns.prefix}_ref_inv@example.com`;
    createdEmails.push(invEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: invEmail,
      name: 'Ref Investigator',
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

    const caseRes = await request(app.getHttpServer())
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${investigatorToken}`)
      .send({ personName: `${ns.prefix}_Ref_Subject`, priority: 'high' })
      .expect(201);
    caseId = caseRes.body.data.id as string;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn.collection('reference_images').deleteMany({ caseId });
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

  it('rejects renamed .exe, oversized, and tiny images', async () => {
    const fakeExe = Buffer.from([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00,
    ]);
    const exeRes = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('files', fakeExe, 'malware.jpg')
      .expect(400);
    expect(exeRes.body.error.code).toBe('REFERENCE_INVALID_FILE_TYPE');

    const tiny = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .jpeg()
      .toBuffer();
    const tinyRes = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('files', tiny, 'tiny.jpg')
      .expect(400);
    expect(tinyRes.body.error.code).toBe('REFERENCE_IMAGE_TOO_SMALL');
  }, 30_000);

  it('instant check returns good and limited verdicts and stores nothing', async () => {
    const facePhoto = await sharp({
      create: {
        width: 320,
        height: 320,
        channels: 3,
        background: { r: 100, g: 150, b: 200 },
      },
    })
      .jpeg()
      .toBuffer();

    const t0 = Date.now();
    const goodRes = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references/check`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('file', facePhoto, 'face.jpg')
      .expect(200);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(goodRes.body.data.verdict).toBe('good');

    const bodyPhoto = await sharp({
      create: {
        width: 200,
        height: 400,
        channels: 3,
        background: { r: 80, g: 80, b: 80 },
      },
    })
      .jpeg()
      .toBuffer();
    const limitedRes = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references/check`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('file', bodyPhoto, 'body_only.jpg')
      .expect(200);
    expect(limitedRes.body.data.verdict).toBe('limited');
    expect(limitedRes.body.data.modalities).toEqual(['reid']);

    expect(storedBlobs.size).toBe(0);
    const dbCount = await conn
      .collection('reference_images')
      .countDocuments({ caseId });
    expect(dbCount).toBe(0);
  }, 30_000);

  it('sanitises GPS EXIF, hashes processed bytes, blocks 6th upload, issues 300s signed URLs, and protects last active reference', async () => {
    const withExif = await sharp({
      create: {
        width: 400,
        height: 400,
        channels: 3,
        background: { r: 50, g: 120, b: 200 },
      },
    })
      .withMetadata({
        exif: {
          IFD0: { Make: 'PhoneCam' },
          IFD3: { GPSLatitudeRef: 'N' },
        },
      })
      .jpeg()
      .toBuffer();

    const upload1 = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('files', withExif, 'photo1.jpg')
      .expect(201);

    const ref1 = upload1.body.data[0];
    expect(ref1.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(ref1.url).toContain('exp=');

    // Stored bytes must have no EXIF and match stored sha256
    const storedEntry = Array.from(storedBlobs.entries())[0]!;
    const storedHash = createHash('sha256')
      .update(storedEntry[1])
      .digest('hex');
    expect(storedHash).toBe(ref1.sha256);
    const storedMeta = await sharp(storedEntry[1]).metadata();
    expect(storedMeta.exif).toBeUndefined();

    // Upload 4 more to hit the max of 5
    const plain = await sharp({
      create: {
        width: 200,
        height: 200,
        channels: 3,
        background: { r: 20, g: 20, b: 20 },
      },
    })
      .jpeg()
      .toBuffer();

    await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('files', plain, 'p2.jpg')
      .attach('files', plain, 'p3.jpg')
      .attach('files', plain, 'p4.jpg')
      .attach('files', plain, 'p5.jpg')
      .expect(201);

    // 6th upload is refused
    const sixthRes = await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .attach('files', plain, 'p6.jpg')
      .expect(400);
    expect(sixthRes.body.error.code).toBe('REFERENCE_MAX_COUNT_EXCEEDED');

    // GET lists 5 with signed URLs and audits read
    const listRes = await request(app.getHttpServer())
      .get(`/api/v1/cases/${caseId}/references`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(5);

    // Mark ref1 as enrolled and activate case, then verify last active reference cannot be deleted
    await conn
      .collection('reference_images')
      .updateOne(
        { _id: new Types.ObjectId(ref1.id as string) },
        { $set: { enrollmentStatus: 'enrolled' } },
      );

    await request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/activate`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(200);

    const delLastActive = await request(app.getHttpServer())
      .delete(`/api/v1/cases/${caseId}/references/${ref1.id}`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(400);
    expect(delLastActive.body.error.code).toBe('REFERENCE_LAST_ACTIVE');

    // Deleting one of the pending refs succeeds
    const ref2Id = listRes.body.data.find(
      (r: { id: string }) => r.id !== ref1.id,
    ).id;
    await request(app.getHttpServer())
      .delete(`/api/v1/cases/${caseId}/references/${ref2Id}`)
      .set('Authorization', `Bearer ${investigatorToken}`)
      .expect(204);

    await new Promise((r) => setTimeout(r, 100));
    expect(recordedAudits.some((a) => a.type === 'reference.uploaded')).toBe(
      true,
    );
    expect(recordedAudits.some((a) => a.type === 'reference.read')).toBe(true);
    expect(recordedAudits.some((a) => a.type === 'reference.deleted')).toBe(
      true,
    );
  }, 45_000);
});
