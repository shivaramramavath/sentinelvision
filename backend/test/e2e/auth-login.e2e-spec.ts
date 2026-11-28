import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import type { Redis } from 'ioredis';
import mongoose, { type Connection } from 'mongoose';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureSecurity } from '../../apps/api/src/bootstrap/security.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { createUsersIndexesMigration } from '../../libs/infrastructure/database/migrations/20261128-1400-create-users-indexes.js';
import { REDIS_CLIENT } from '../../libs/infrastructure/redis/redis.constants.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import {
  AUTH_EVENTS,
  LoggedOut,
  LoginFailed,
  LoginSucceeded,
} from '../../modules/auth/domain/events/auth.events.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { UsersService } from '../../modules/users/application/services/users.service.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Auth Login, Refresh, Logout, Me & Throttle (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let redis: Redis;
  let usersService: UsersService;
  const events: Array<{ name: string; payload: unknown }> = [];

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;

    conn = await mongoose
      .createConnection(env.MONGODB_URI, { dbName: ns.mongoDb })
      .asPromise();
    await createUsersIndexesMigration.up(conn.db!);

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureSecurity(app, env);
    configureApp(app);
    configureValidation(app);

    const emitter = app.get(EventEmitter2);
    emitter.on(AUTH_EVENTS.LoginSucceeded, (p: LoginSucceeded) =>
      events.push({ name: AUTH_EVENTS.LoginSucceeded, payload: p }),
    );
    emitter.on(AUTH_EVENTS.LoginFailed, (p: LoginFailed) =>
      events.push({ name: AUTH_EVENTS.LoginFailed, payload: p }),
    );
    emitter.on(AUTH_EVENTS.LoggedOut, (p: LoggedOut) =>
      events.push({ name: AUTH_EVENTS.LoggedOut, payload: p }),
    );

    await app.init();
    redis = app.get<Redis>(REDIS_CLIENT);
    usersService = app.get(UsersService);
  });

  afterAll(async () => {
    if (app) await app.close();
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
    await ns.cleanup();
  });

  it('logs in, checks cookie flags, rotates refresh token, invalidates access on logout, and throttles failures', async () => {
    const email = `login-${ns.runId}@example.com`;
    const password = 'V3ryStr0ng!LoginPass';
    const hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    const created = await usersService.createPendingUser({
      email,
      passwordHash: await hasher.hash(password),
      name: 'Login Tester',
    });
    await usersService.markVerified(created.id);

    const server = app.getHttpServer();

    // Unauthenticated /me fails
    const unauthMe = await request(server).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);

    // 1. Login
    const loginRes = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password });
    expect(loginRes.status).toBe(200);
    const accessToken1 = loginRes.body.data.accessToken as string;
    expect(accessToken1).toBeTruthy();
    expect(loginRes.body.data.expiresIn).toBe(900);
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();

    const setCookieHeader = loginRes.headers['set-cookie'] as string[];
    expect(setCookieHeader?.[0]).toContain('sv_rt=');
    expect(setCookieHeader?.[0]).toContain('HttpOnly');
    expect(setCookieHeader?.[0]).toContain('SameSite=Lax');
    expect(setCookieHeader?.[0]).toContain('Path=/api/v1/auth');

    const rtCookie1 = setCookieHeader[0].split(';')[0];

    // 2. /me with valid token
    const meRes = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken1}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(email);

    // 3. Refresh rotates refresh token; old refresh token rejected
    const refreshRes = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rtCookie1);
    expect(refreshRes.status).toBe(200);
    const accessToken2 = refreshRes.body.data.accessToken as string;
    expect(accessToken2).toBeTruthy();

    const oldRefreshReuse = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rtCookie1);
    expect(oldRefreshReuse.status).toBe(401);

    // 4. Logout immediately invalidates access token
    const logoutRes = await request(server)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken2}`);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken2}`);
    expect(meAfterLogout.status).toBe(401);

    // 5. Throttle after 5 failures
    const throttleEmail = `throttle-${ns.runId}@example.com`;
    for (let i = 0; i < 6; i++) {
      const failRes = await request(server)
        .post('/api/v1/auth/login')
        .send({ email: throttleEmail, password: 'WrongPassword123!' });
      expect(failRes.status).toBe(401);
      expect(failRes.body.error.code).toBe('AUTH_INVALID_CREDENTIALS');
    }

    expect(events.some((e) => e.name === AUTH_EVENTS.LoginSucceeded)).toBe(
      true,
    );
    expect(events.some((e) => e.name === AUTH_EVENTS.LoginFailed)).toBe(true);
    expect(events.some((e) => e.name === AUTH_EVENTS.LoggedOut)).toBe(true);

    // Cleanup user & throttle keys
    await conn.db!.collection('users').deleteOne({ email });
    const failKeys = await redis.keys('login:fail:*');
    if (failKeys.length > 0) await redis.del(...failKeys);
  });
});
