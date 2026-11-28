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

describe('Mobile WebRTC Publishing & Revocation (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  let mtxServer: http.Server;
  const mtxPaths = new Map<string, Record<string, unknown>>();
  const kickedSessions: string[] = [];
  const createdEmails: string[] = [];

  let adminToken = '';
  let mobile1Token = '';
  let mobile2Token = '';

  beforeAll(async () => {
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
          mtxPaths.delete(name);
          res.writeHead(200).end(JSON.stringify({ status: 'ok' }));
          return;
        }
        if (req.method === 'GET' && url.pathname.startsWith('/v3/paths/get/')) {
          const name = decodeURIComponent(
            url.pathname.replace('/v3/paths/get/', ''),
          );
          if (!mtxPaths.has(name)) {
            res.writeHead(404).end();
            return;
          }
          res.writeHead(200).end(
            JSON.stringify({
              ready: true,
              source: { type: 'webRTCSession', id: `sess-${name}` },
              readers: [],
              bytesReceived: 1024,
            }),
          );
          return;
        }
        if (
          req.method === 'POST' &&
          url.pathname.startsWith('/v3/webrtcsessions/kick/')
        ) {
          const id = decodeURIComponent(
            url.pathname.replace('/v3/webrtcsessions/kick/', ''),
          );
          kickedSessions.push(id);
          res.writeHead(200).end(JSON.stringify({ status: 'ok' }));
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

    const pw = 'StrongPassword123!';
    const adminEmail = `${ns.prefix}_mp_admin@example.com`;
    const mob1Email = `${ns.prefix}_mp_mob1@example.com`;
    const mob2Email = `${ns.prefix}_mp_mob2@example.com`;
    createdEmails.push(adminEmail, mob1Email, mob2Email);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: adminEmail,
      name: 'MP Admin',
      passwordHash: hash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
    });
    await userRepo.create({
      email: mob1Email,
      name: 'MP Mobile 1',
      passwordHash: hash,
      role: Role.MobileOperator,
      status: UserStatus.Active,
      emailVerified: true,
    });
    await userRepo.create({
      email: mob2Email,
      name: 'MP Mobile 2',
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

    mobile1Token = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/mobile/login')
        .send({ email: mob1Email, password: pw })
        .expect(200)
    ).body.data.accessToken;

    mobile2Token = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/mobile/login')
        .send({ email: mob2Email, password: pw })
        .expect(200)
    ).body.data.accessToken;
  }, 45_000);

  afterAll(async () => {
    if (conn) {
      await conn
        .collection('camera_devices')
        .deleteMany({ name: { $regex: /^E2E MP Device / } });
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E MP Device / } });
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

  it('enforces approval for publish tokens, isolates paths, updates owner location, and kicks publisher on revoke', async () => {
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${mobile1Token}`)
      .send({ name: `E2E MP Device ${Date.now()}` })
      .expect(201);
    const deviceId = regRes.body.data.id as string;

    // 1. Unapproved device gets no publish token (403)
    await request(app.getHttpServer())
      .post(`/api/v1/devices/${deviceId}/publish-token`)
      .set('Authorization', `Bearer ${mobile1Token}`)
      .expect(403);

    // 2. Admin approves device -> linked camera created
    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);
    const cameraId = approveRes.body.data.cameraId as string;

    await new Promise((r) => setTimeout(r, 200));

    // 3. Owner gets 5m publish token bound to cam_{cameraId}
    const pubRes = await request(app.getHttpServer())
      .post(`/api/v1/devices/${deviceId}/publish-token`)
      .set('Authorization', `Bearer ${mobile1Token}`)
      .expect(200);

    const { token, whipUrl, path } = pubRes.body.data as {
      token: string;
      whipUrl: string;
      path: string;
    };
    expect(path).toBe(`cam_${cameraId}`);
    expect(whipUrl).toContain(`${path}/whip`);

    // 4. Auth hook accepts publish on cam_{cameraId}, rejects another path
    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'publish',
        path,
        protocol: 'webrtc',
        password: token,
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'publish',
        path: 'cam_other_camera',
        protocol: 'webrtc',
        password: token,
      })
      .expect(401);

    // 5. Mobile location update allowed for owner, forbidden for non-owner
    await request(app.getHttpServer())
      .patch(`/api/v1/cameras/${cameraId}/location`)
      .set('Authorization', `Bearer ${mobile2Token}`)
      .send({ lat: 12.9716, lng: 77.5946 })
      .expect(403);

    const locRes = await request(app.getHttpServer())
      .patch(`/api/v1/cameras/${cameraId}/location`)
      .set('Authorization', `Bearer ${mobile1Token}`)
      .send({ lat: 12.9716, lng: 77.5946 })
      .expect(200);
    expect(locRes.body.data.lat).toBeCloseTo(12.9716, 4);
    expect(locRes.body.data.lng).toBeCloseTo(77.5946, 4);

    // 6. Revoke kicks publisher session, removes paths, and invalidates publish token
    await request(app.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await new Promise((r) => setTimeout(r, 250));

    expect(kickedSessions).toContain(`sess-${path}`);
    expect(mtxPaths.has(path)).toBe(false);

    await request(app.getHttpServer())
      .post('/api/v1/internal/mediamtx/auth')
      .send({
        ip: '127.0.0.1',
        action: 'publish',
        path,
        protocol: 'webrtc',
        password: token,
      })
      .expect(401);
  });
});
