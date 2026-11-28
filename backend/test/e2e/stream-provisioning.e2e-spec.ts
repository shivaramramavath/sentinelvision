import http from 'node:http';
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
import { loadEnv } from '../../libs/configuration/env.schema.js';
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

describe('Stream Provisioning & MediaMTX Auth Hook (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  let mtxServer: http.Server;
  const mtxPaths = new Map<string, Record<string, unknown>>();
  const createdEmails: string[] = [];
  let adminToken = '';

  beforeAll(async () => {
    // Lightweight MediaMTX v3 control API server to verify real HTTP adapter calls
    mtxServer = http.createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const bodyStr = Buffer.concat(chunks).toString('utf8');
        const body = bodyStr
          ? (JSON.parse(bodyStr) as Record<string, unknown>)
          : {};

        if (
          req.method === 'POST' &&
          url.pathname.startsWith('/v3/config/paths/add/')
        ) {
          const name = decodeURIComponent(
            url.pathname.replace('/v3/config/paths/add/', ''),
          );
          if (mtxPaths.has(name)) {
            res.writeHead(400).end(JSON.stringify({ error: 'already exists' }));
            return;
          }
          mtxPaths.set(name, body);
          res.writeHead(200).end(JSON.stringify({ status: 'ok' }));
          return;
        }

        if (
          req.method === 'POST' &&
          url.pathname.startsWith('/v3/config/paths/replace/')
        ) {
          const name = decodeURIComponent(
            url.pathname.replace('/v3/config/paths/replace/', ''),
          );
          mtxPaths.set(name, body);
          res.writeHead(200).end(JSON.stringify({ status: 'ok' }));
          return;
        }

        if (
          req.method === 'DELETE' &&
          url.pathname.startsWith('/v3/config/paths/delete/')
        ) {
          const name = decodeURIComponent(
            url.pathname.replace('/v3/config/paths/delete/', ''),
          );
          if (!mtxPaths.has(name)) {
            res.writeHead(404).end(JSON.stringify({ error: 'not found' }));
            return;
          }
          mtxPaths.delete(name);
          res.writeHead(200).end(JSON.stringify({ status: 'ok' }));
          return;
        }

        if (req.method === 'GET' && url.pathname.startsWith('/v3/paths/get/')) {
          const name = decodeURIComponent(
            url.pathname.replace('/v3/paths/get/', ''),
          );
          if (!mtxPaths.has(name)) {
            res.writeHead(404).end(JSON.stringify({ error: 'not found' }));
            return;
          }
          res
            .writeHead(200)
            .end(
              JSON.stringify({ ready: false, readers: [], bytesReceived: 0 }),
            );
          return;
        }

        res.writeHead(404).end();
      });
    });

    await new Promise<void>((resolve) =>
      mtxServer.listen(0, '127.0.0.1', resolve),
    );
    const addr = mtxServer.address();
    const mtxPort = typeof addr === 'object' && addr ? addr.port : 0;

    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);
    process.env.MEDIAMTX_API_URL = `http://127.0.0.1:${mtxPort}`;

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

    const adminEmail = `${ns.prefix}_stream_admin@example.com`;
    const pw = 'AdminPassword123!';
    createdEmails.push(adminEmail);

    await userRepo.create({
      email: adminEmail,
      name: 'Stream Admin',
      passwordHash: await hasher.hash(pw),
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: pw })
      .expect(200);
    adminToken = loginRes.body.data.accessToken as string;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E Stream Cam / } });
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await app?.close();
    await new Promise<void>((resolve) => mtxServer?.close(() => resolve()));
    await ns.cleanup();
  }, 30_000);

  it('provisions 3 paths on camera creation and removes them on camera deletion', async () => {
    const rtspSecret = 'rtsp://cam-user:secret@10.0.0.55:554/stream1';
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/cameras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'cctv',
        name: `E2E Stream Cam ${Date.now()}`,
        lat: 12.9716,
        lng: 77.5946,
        heading: 90,
        fovDeg: 60,
        rangeM: 50,
        rtspUrl: rtspSecret,
      })
      .expect(201);

    const cameraId = createRes.body.data.id as string;

    // Wait briefly for async EventEmitter2 listener to complete HTTP calls + Mongo update
    await new Promise((r) => setTimeout(r, 250));

    const ingestName = `cam_${cameraId}`;
    const previewName = `cam_${cameraId}_preview`;
    const aiName = `cam_${cameraId}_ai`;

    expect(mtxPaths.has(ingestName)).toBe(true);
    expect(mtxPaths.has(previewName)).toBe(true);
    expect(mtxPaths.has(aiName)).toBe(true);

    // Decrypted RTSP URL is passed only to MediaMTX ingest config
    expect(mtxPaths.get(ingestName)?.source).toBe(rtspSecret);
    expect(mtxPaths.get(ingestName)?.runOnReady).toContain(aiName);
    expect(mtxPaths.get(previewName)?.source).toContain(ingestName);

    // Camera document in MongoDB stores derived streamPaths
    const camDoc = await conn
      .collection('cameras')
      .findOne({
        _id: new (await import('mongoose')).Types.ObjectId(cameraId),
      });
    expect(camDoc?.streamPaths).toEqual({
      ingest: ingestName,
      preview: previewName,
      ai: aiName,
    });

    // Delete camera -> removes all 3 paths
    await request(app.getHttpServer())
      .delete(`/api/v1/cameras/${cameraId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await new Promise((r) => setTimeout(r, 250));

    expect(mtxPaths.has(ingestName)).toBe(false);
    expect(mtxPaths.has(previewName)).toBe(false);
    expect(mtxPaths.has(aiName)).toBe(false);
  });

  it('denies all MediaMTX auth hook requests by default (401)', async () => {
    for (const action of ['publish', 'read', 'playback', 'api', 'metrics']) {
      await request(app.getHttpServer())
        .post('/api/v1/internal/mediamtx/auth')
        .send({
          ip: '172.18.0.5',
          action,
          path: 'cam_test',
          protocol: 'rtsp',
        })
        .expect(401);
    }
  });
});
