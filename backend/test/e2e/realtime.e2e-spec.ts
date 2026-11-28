import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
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
  type IRealtimePublisher,
  REALTIME_EVENTS,
  REALTIME_PUBLISHER,
  RedisIoAdapter,
} from '../../libs/infrastructure/websocket/index.js';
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

function connectClient(baseUrl: string, token?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(`${baseUrl}/realtime`, {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: false,
      auth: token ? { token } : {},
    });

    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => {
      socket.disconnect();
      reject(err);
    });
  });
}

function waitForEvent<T>(
  socket: Socket,
  event: string,
  timeoutMs = 3000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEvent);
      reject(new Error(`Timed out waiting for socket event: ${event}`));
    }, timeoutMs);

    const onEvent = (payload: T): void => {
      clearTimeout(timer);
      resolve(payload);
    };

    socket.once(event, onEvent);
  });
}

describe('Realtime Socket Gateway (E2E)', () => {
  const ns = createTestNamespace();
  let app1: INestApplication;
  let app2: INestApplication;
  let adapter1: RedisIoAdapter;
  let adapter2: RedisIoAdapter;
  let url1 = '';
  let url2 = '';
  let conn: Connection;
  let userRepo: IUserRepository;
  let hasher: IPasswordHasher;
  let publisher1: IRealtimePublisher;
  const createdEmails: string[] = [];
  const openSockets: Socket[] = [];

  let adminEmail = '';
  let adminPassword = 'AdminPassword123!';
  let adminToken = '';

  let mobileEmail = '';
  let mobilePassword = 'MobilePassword123!';
  let mobileToken = '';
  let mobileUserId = '';

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;
    process.env.REDIS_DB = String(ns.redisDb);

    const buildApp = async () => {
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

      const app = moduleRef.createNestApplication();
      app.use(cookieParser());
      configureApp(app);
      configureValidation(app);
      const config = app.get<AppConfig>(APP_CONFIG);
      const adapter = new RedisIoAdapter(app, config);
      await adapter.connectToRedis();
      app.useWebSocketAdapter(adapter);
      await app.listen(0);
      const address = app.getHttpServer().address();
      const port = typeof address === 'object' && address ? address.port : 0;
      return { app, adapter, url: `http://127.0.0.1:${port}` };
    };

    const inst1 = await buildApp();
    const inst2 = await buildApp();
    app1 = inst1.app;
    app2 = inst2.app;
    adapter1 = inst1.adapter;
    adapter2 = inst2.adapter;
    url1 = inst1.url;
    url2 = inst2.url;

    conn = app1.get<Connection>(getConnectionToken());
    userRepo = app1.get<IUserRepository>(USER_REPOSITORY);
    hasher = app1.get<IPasswordHasher>(PASSWORD_HASHER);
    publisher1 = app1.get<IRealtimePublisher>(REALTIME_PUBLISHER);

    adminEmail = `${ns.prefix}_rt_admin@example.com`;
    mobileEmail = `${ns.prefix}_rt_mobile@example.com`;
    createdEmails.push(adminEmail, mobileEmail);

    const adminHash = await hasher.hash(adminPassword);
    await userRepo.create({
      email: adminEmail,
      name: 'RT Admin',
      passwordHash: adminHash,
      role: Role.SuperAdmin,
      status: UserStatus.Active,
      emailVerified: true,
    });

    const mobileHash = await hasher.hash(mobilePassword);
    const mobileUser = await userRepo.create({
      email: mobileEmail,
      name: 'RT Mobile',
      passwordHash: mobileHash,
      role: Role.MobileOperator,
      status: UserStatus.Active,
      emailVerified: true,
    });
    mobileUserId = mobileUser.id;

    const adminLogin = await request(app1.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    adminToken = adminLogin.body.data.accessToken;

    const mobileLogin = await request(app1.getHttpServer())
      .post('/api/v1/auth/mobile/login')
      .send({ email: mobileEmail, password: mobilePassword })
      .expect(200);
    mobileToken = mobileLogin.body.data.accessToken;
  }, 60_000);

  afterAll(async () => {
    openSockets.forEach((s) => s.disconnect());
    if (conn) {
      await conn
        .collection('camera_devices')
        .deleteMany({ name: { $regex: /^E2E RT Device / } });
      await conn
        .collection('cameras')
        .deleteMany({ name: { $regex: /^E2E RT Device / } });
      if (createdEmails.length > 0) {
        await conn
          .collection('users')
          .deleteMany({ email: { $in: createdEmails } });
      }
    }
    await adapter1?.close();
    await adapter2?.close();
    await app1?.close();
    await app2?.close();
    await ns.cleanup();
  }, 30_000);

  it('rejects unauthenticated and invalid-token handshakes', async () => {
    await expect(connectClient(url1)).rejects.toThrow(/Unauthorized/i);
    await expect(connectClient(url1, 'not-a-valid-jwt')).rejects.toThrow(
      /Unauthorized/i,
    );
  });

  it('broadcasts events across two API instances via Redis adapter under 500ms', async () => {
    const adminSocketOnApp2 = await connectClient(url2, adminToken);
    openSockets.push(adminSocketOnApp2);

    const start = Date.now();
    const received = waitForEvent<{ deviceId: string; ownerId: string }>(
      adminSocketOnApp2,
      REALTIME_EVENTS.DevicePending,
    );

    await publisher1.emitToRole(
      Role.SuperAdmin,
      REALTIME_EVENTS.DevicePending,
      {
        deviceId: 'dev-cross-1',
        ownerId: mobileUserId,
        status: 'pending',
        timestamp: new Date().toISOString(),
      },
    );

    const payload = await received;
    const latency = Date.now() - start;
    expect(payload.deviceId).toBe('dev-cross-1');
    expect(latency).toBeLessThan(500);
  });

  it('enforces room permissions for subscribe.case and subscribe.camera', async () => {
    const mobileSocket = await connectClient(url1, mobileToken);
    const adminSocket = await connectClient(url2, adminToken);
    openSockets.push(mobileSocket, adminSocket);

    const denied = await mobileSocket.emitWithAck('subscribe.case', {
      caseId: 'case-123',
    });
    expect(denied.data ?? denied).toEqual({
      ok: false,
      room: 'case:case-123',
      error: 'Forbidden',
    });

    const allowedCase = await adminSocket.emitWithAck('subscribe.case', {
      caseId: 'case-123',
    });
    expect(allowedCase.data ?? allowedCase).toEqual({
      ok: true,
      room: 'case:case-123',
    });

    const allowedCamera = await adminSocket.emitWithAck('subscribe.camera', {
      cameraId: 'cam-123',
    });
    expect(allowedCamera.data ?? allowedCamera).toEqual({
      ok: true,
      room: 'camera:cam-123',
    });

    const unsubscribed = await adminSocket.emitWithAck('unsubscribe', {
      room: 'case:case-123',
    });
    expect(unsubscribed.data ?? unsubscribed).toEqual({
      ok: true,
      room: 'case:case-123',
    });
  });

  it('emits device.pending and device.updated on real device registration and approval', async () => {
    const adminSocket = await connectClient(url2, adminToken);
    const mobileSocket = await connectClient(url1, mobileToken);
    openSockets.push(adminSocket, mobileSocket);

    const pendingPromise = waitForEvent<{ deviceId: string; status: string }>(
      adminSocket,
      REALTIME_EVENTS.DevicePending,
    );

    const regRes = await request(app1.getHttpServer())
      .post('/api/v1/devices/register')
      .set('Authorization', `Bearer ${mobileToken}`)
      .send({
        name: `E2E RT Device ${Date.now()}`,
      })
      .expect(201);

    const deviceId = regRes.body.data.id as string;
    const pendingEvent = await pendingPromise;
    expect(pendingEvent.deviceId).toBe(deviceId);
    expect(pendingEvent.status).toBe('pending');

    const updatedPromise = waitForEvent<{
      deviceId: string;
      status: string;
      cameraId?: string;
    }>(mobileSocket, REALTIME_EVENTS.DeviceUpdated);

    await request(app1.getHttpServer())
      .patch(`/api/v1/devices/${deviceId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    const updatedEvent = await updatedPromise;
    expect(updatedEvent.deviceId).toBe(deviceId);
    expect(updatedEvent.status).toBe('approved');
    expect(updatedEvent.cameraId).toBeTruthy();
  });

  it('disconnects active sockets immediately when the session logs out', async () => {
    const freshLogin = await request(app1.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    const freshToken = freshLogin.body.data.accessToken as string;
    const cookies = freshLogin.headers['set-cookie'];

    const socketOnApp2 = await connectClient(url2, freshToken);
    openSockets.push(socketOnApp2);

    const disconnected = new Promise<string>((resolve) => {
      socketOnApp2.once('disconnect', (reason) => resolve(reason));
    });

    await request(app1.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${freshToken}`)
      .set('Cookie', cookies)
      .expect(200);

    const reason = await disconnected;
    expect(reason).toBe('io server disconnect');
  });
});
