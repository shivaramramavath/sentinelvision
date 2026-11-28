import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { Redis } from 'ioredis';
import type { Connection } from 'mongoose';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { APP_CONFIG } from '../../libs/configuration/configuration.module.js';
import {
  loadEnv,
  type AppConfig,
} from '../../libs/configuration/env.schema.js';
import {
  LOCK_SERVICE,
  type ILock,
} from '../../libs/infrastructure/redis/lock.interface.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import {
  REALTIME_EVENTS,
  RedisIoAdapter,
} from '../../libs/infrastructure/websocket/index.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { CameraStatusService } from '../../modules/cameras/application/services/camera-status.service.js';
import { heartbeatKey } from '../../modules/cameras/application/services/heartbeat.service.js';
import { CAMERA_REPOSITORY } from '../../modules/cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../modules/cameras/domain/interfaces/camera-repository.interface.js';
import { OfflineSweeperJob } from '../../modules/cameras/infrastructure/jobs/offline-sweeper.job.js';
import { MailQueueService } from '../../modules/mail/application/services/mail-queue.service.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import type { IUserRepository } from '../../modules/users/domain/interfaces/user-repository.interface.js';
import { USER_REPOSITORY } from '../../modules/users/users.tokens.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Heartbeat, Status Transitions & Offline Sweeper (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let adapter: RedisIoAdapter;
  let url = '';
  let conn: Connection;
  let redis: Redis;
  let lock: ILock;
  let cameraRepo: ICameraRepository;
  let statusService: CameraStatusService;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  const createdEmails: string[] = [];
  const openSockets: Socket[] = [];

  let adminToken = '';
  let mobileToken = '';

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
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    configureValidation(app);

    const config = app.get<AppConfig>(APP_CONFIG);
    adapter = new RedisIoAdapter(app, config);
    await adapter.connectToRedis();
    app.useWebSocketAdapter(adapter);
    await app.listen(0);
    const addr = app.getHttpServer().address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    url = `http://127.0.0.1:${port}`;

    conn = app.get<Connection>(getConnectionToken());
    redis = app.get<Redis>(REDIS_CLIENT);
    lock = app.get<ILock>(LOCK_SERVICE);
    cameraRepo = app.get<ICameraRepository>(CAMERA_REPOSITORY);
    statusService = app.get<CameraStatusService>(CameraStatusService);
    userRepo = app.get<IUserRepository>(USER_REPOSITORY);
    hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);

    const pw = 'StrongPassword123!';
    const adminEmail = `${ns.prefix}_hb_admin@example.com`;
    const mobEmail = `${ns.prefix}_hb_mob@example.com`;
    createdEmails.push(adminEmail, mobEmail);

    const hash = await hasher.hash(pw);
    await userRepo.create({
      email: adminEmail,
      name: 'HB Admin',
      passwordHash: hash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
    });
    await userRepo.create({
      email: mobEmail,
      name: 'HB Mobile',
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

    mobileToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/mobile/login')
        .send({ email: mobEmail, password: pw })
        .expect(200)
    ).body.data.accessToken;
  }, 45_000);

  afterAll(async () => {
    openSockets.forEach((s) => s.disconnect());
    if (conn) {
      await conn
        .collection('camera_devices')
        .deleteMany({ name: { $regex: /^E2E HB Device / } });
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E HB Device / } });
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await adapter?.close();
    await app?.close();
    await ns.cleanup();
  }, 30_000);

  it('records heartbeat in Redis + buffer without per-beat Mongo lastHeartbeatAt writes, syncs ctx:cameras, and sweeps expired cameras to offline via single locked sweeper', async () => {
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ name: `E2E HB Device ${Date.now()}` })
      .expect(201);
    const deviceId = regRes.body.data.id as string;

    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);
    const cameraId = approveRes.body.data.cameraId as string;

    // Connect admin socket and listen for camera.status
    const adminSocket = await new Promise<Socket>((resolve, reject) => {
      const s = io(`${url}/realtime`, {
        transports: ['websocket'],
        reconnection: false,
        auth: { token: adminToken },
      });
      s.once('connect', () => resolve(s));
      s.once('connect_error', reject);
    });
    openSockets.push(adminSocket);

    const onlineEvent = new Promise<{ cameraId: string; to: string }>(
      (resolve) => {
        adminSocket.once(REALTIME_EVENTS.CameraStatus, resolve);
      },
    );

    await request(app.getHttpServer())
      .post(`/api/v1/cameras/${cameraId}/heartbeat`)
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({ batteryPct: 82, networkType: 'wifi' })
      .expect(200);

    const evt1 = await onlineEvent;
    expect(evt1.cameraId).toBe(cameraId);
    expect(evt1.to).toBe('online');

    // hb:{id} TTL <= 45s and > 0; write-behind buffer holds lastHeartbeatAt; Mongo lastHeartbeatAt stays undefined
    const ttl = await redis.ttl(heartbeatKey(cameraId));
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(45);

    const buffered = await redis.hget('buf:camera:lastHeartbeat', cameraId);
    expect(buffered).toBeTruthy();

    const camOnline = await cameraRepo.findById(cameraId);
    expect(camOnline?.status).toBe('online');
    expect(camOnline?.lastHeartbeatAt).toBeUndefined();

    const ctxRaw = await redis.hget('ctx:cameras', cameraId);
    expect(ctxRaw).toBeTruthy();
    expect(JSON.parse(ctxRaw as string).status).toBe('online');

    // Expire hb:{id} and run two sweeper instances concurrently -> only one acquires the Redis lock
    await redis.del(heartbeatKey(cameraId));
    const offlineEvent = new Promise<{ cameraId: string; to: string }>(
      (resolve) => {
        adminSocket.once(REALTIME_EVENTS.CameraStatus, resolve);
      },
    );

    const sweeper1 = new OfflineSweeperJob(
      lock,
      cameraRepo,
      redis,
      statusService,
    );
    const sweeper2 = new OfflineSweeperJob(
      lock,
      cameraRepo,
      redis,
      statusService,
    );
    const [ran1, ran2] = await Promise.all([sweeper1.tick(), sweeper2.tick()]);
    expect([ran1, ran2].filter(Boolean)).toHaveLength(1);

    const evt2 = await offlineEvent;
    expect(evt2.cameraId).toBe(cameraId);
    expect(evt2.to).toBe('offline');

    const camOffline = await cameraRepo.findById(cameraId);
    expect(camOffline?.status).toBe('offline');
  });
});
