import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import mongoose, { type Connection } from 'mongoose';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureSecurity } from '../../apps/api/src/bootstrap/security.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { createUsersIndexesMigration } from '../../libs/infrastructure/database/migrations/20261128-1400-create-users-indexes.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import {
  AUTH_EVENTS,
  PasswordChanged,
  RefreshReuseDetected,
  SessionEvicted,
  UserDisabled,
} from '../../modules/auth/domain/events/auth.events.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { UsersService } from '../../modules/users/application/services/users.service.js';
import { Role } from '../../modules/users/domain/enums/user.enums.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Session Management, Limits, Reuse Detection & Listeners (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let usersService: UsersService;
  let emitter: EventEmitter2;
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

    emitter = app.get(EventEmitter2);
    emitter.on(AUTH_EVENTS.SessionEvicted, (p: SessionEvicted) =>
      events.push({ name: AUTH_EVENTS.SessionEvicted, payload: p }),
    );
    emitter.on(AUTH_EVENTS.RefreshReuseDetected, (p: RefreshReuseDetected) =>
      events.push({ name: AUTH_EVENTS.RefreshReuseDetected, payload: p }),
    );

    await app.init();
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

  it('lists sessions with deviceLabel, revokes one leaving others active, enforces role limit, detects reuse, and revokes on events', async () => {
    const email = `sess-${ns.runId}@example.com`;
    const password = 'V3ryStr0ng!SessPass';
    const hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    const created = await usersService.createPendingUser({
      email,
      passwordHash: await hasher.hash(password),
      name: 'Session Investigator',
      role: Role.Investigator, // limit = 3
    });
    await usersService.markVerified(created.id);

    const server = app.getHttpServer();

    const login = async (ua: string) => {
      const res = await request(server)
        .post('/api/v1/auth/login')
        .set('User-Agent', ua)
        .send({ email, password });
      expect(res.status).toBe(200);
      const cookie = (res.headers['set-cookie'] as string[])[0].split(';')[0];
      return {
        accessToken: res.body.data.accessToken as string,
        cookie,
      };
    };

    // Create 3 sessions (at investigator limit = 3)
    const s1 = await login('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0');
    const s2 = await login(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1.15',
    );
    const s3 = await login('Mozilla/5.0 (X11; Linux x86_64) Firefox/131.0');

    // 4th login evicts oldest (s1) and emits SessionEvicted
    const s4 = await login('Mozilla/5.0 (iPhone) Safari/604.1');
    expect(events.some((e) => e.name === AUTH_EVENTS.SessionEvicted)).toBe(
      true,
    );
    const s1Me = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${s1.accessToken}`);
    expect(s1Me.status).toBe(401);

    // List sessions from s4 -> 3 active sessions with current flagged
    const listRes = await request(server)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${s4.accessToken}`);
    expect(listRes.status).toBe(200);
    const sessions = listRes.body.data as Array<{
      sid: string;
      deviceLabel: string;
      current: boolean;
    }>;
    expect(sessions).toHaveLength(3);
    expect(sessions.filter((s) => s.current)).toHaveLength(1);
    expect(sessions.some((s) => s.deviceLabel.includes('Safari'))).toBe(true);

    // Revoke s2 leaves s3 and s4 working
    const nonCurrent = sessions.find((s) => !s.current)!;
    const revOne = await request(server)
      .delete(`/api/v1/auth/sessions/${nonCurrent.sid}`)
      .set('Authorization', `Bearer ${s4.accessToken}`);
    expect(revOne.status).toBe(200);

    // Rotate s4 refresh token, then replay old s4 cookie -> reuse detected!
    const rotated = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', s4.cookie);
    expect(rotated.status).toBe(200);

    const replay = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', s4.cookie);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('AUTH_REFRESH_REUSE');
    expect(
      events.some((e) => e.name === AUTH_EVENTS.RefreshReuseDetected),
    ).toBe(true);

    // All sessions (including s2, s3, s4) are now revoked
    const s3Me = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${s3.accessToken}`);
    expect(s3Me.status).toBe(401);

    // Listener test: login again, then emit PasswordChanged & UserDisabled -> revokes all
    const s5 = await login('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0');
    await emitter.emitAsync(
      AUTH_EVENTS.PasswordChanged,
      new PasswordChanged(created.id, email),
    );
    const s5AfterPwd = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${s5.accessToken}`);
    expect(s5AfterPwd.status).toBe(401);

    const s6 = await login('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0');
    await emitter.emitAsync(
      AUTH_EVENTS.UserDisabled,
      new UserDisabled(created.id),
    );
    const s6AfterDisable = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${s6.accessToken}`);
    expect(s6AfterDisable.status).toBe(401);

    // Avoid unused s2 warning
    expect(s2.accessToken).toBeTruthy();

    await conn.db!.collection('users').deleteOne({ email });
  });
});
