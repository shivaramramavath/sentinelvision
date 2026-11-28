import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { ApiModule } from '../../apps/api/src/api.module.js';
import { configureApp } from '../../apps/api/src/bootstrap/app.bootstrap.js';
import { configureSecurity } from '../../apps/api/src/bootstrap/security.bootstrap.js';
import { configureValidation } from '../../apps/api/src/bootstrap/validation.bootstrap.js';
import { AppException } from '../../libs/core/application/exceptions/base.exception.js';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { OAuthStateService } from '../../modules/auth/application/services/oauth-state.service.js';
import { OAuthService } from '../../modules/auth/application/services/oauth.service.js';
import { PASSWORD_HASHER } from '../../modules/auth/auth.tokens.js';
import {
  AUTH_EVENTS,
  LoginSucceeded,
} from '../../modules/auth/domain/events/auth.events.js';
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { UsersService } from '../../modules/users/application/services/users.service.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { createTestNamespace } from '../support/namespace.js';

describe('OAuth Linking, State, One-Time Code Exchange & Status Checks (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let oauthService: OAuthService;
  let stateService: OAuthStateService;
  let usersService: UsersService;
  const createdEmails: string[] = [];
  const loginEvents: LoginSucceeded[] = [];

  beforeAll(async () => {
    const env = loadEnv();
    process.env.MONGODB_URI = env.MONGODB_URI;

    const moduleRef = await Test.createTestingModule({
      imports: [ApiModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureSecurity(app, env);
    configureApp(app);
    configureValidation(app);

    const emitter = app.get(EventEmitter2);
    emitter.on(AUTH_EVENTS.LoginSucceeded, (p: LoginSucceeded) =>
      loginEvents.push(p),
    );

    await app.init();
    oauthService = app.get(OAuthService);
    stateService = app.get(OAuthStateService);
    usersService = app.get(UsersService);
  }, 30000);

  afterAll(async () => {
    if (app) {
      const appConn = app.get<Connection>(getConnectionToken());
      await appConn.db!.collection('users').deleteMany({
        email: { $in: createdEmails },
      });
      await app.close();
    }
    await ns.cleanup();
  });

  it('rejects unverified email, tampered state, links existing role safely, blocks disabled, and exchanges one-time code once', async () => {
    const server = app.getHttpServer();

    // 1. State issue + tampered state rejection
    const validState = await stateService.issueState('google');
    await expect(
      stateService.consumeState('tampered-state', 'google'),
    ).rejects.toThrow(AppException);
    await expect(
      stateService.consumeState(validState, 'github'),
    ).rejects.toThrow(AppException);

    // 2. Unverified provider email rejected
    await expect(
      oauthService.handleProfile(
        {
          provider: 'google',
          providerId: 'g-unverified',
          email: `unver-${ns.runId}@example.com`,
          emailVerified: false,
          name: 'Unverified',
        },
        { ip: '127.0.0.1', userAgent: 'vitest' },
      ),
    ).rejects.toThrow(AppException);

    // 3. New OAuth user created as active verified viewer, redirect has only ?code=...
    const newEmail = `oauth-new-${ns.runId}@example.com`;
    createdEmails.push(newEmail);
    const newResult = await oauthService.handleProfile(
      {
        provider: 'google',
        providerId: `g-${ns.runId}`,
        email: newEmail,
        emailVerified: true,
        name: 'OAuth Viewer',
      },
      { ip: '127.0.0.1', userAgent: 'Chrome/130.0.0.0' },
    );

    expect(newResult.redirectUrl).toContain('/oauth/callback?code=');
    expect(newResult.redirectUrl).not.toContain(newResult.refreshToken);

    const code1 = new URL(newResult.redirectUrl).searchParams.get('code')!;
    const ex1 = await request(server)
      .post('/api/v1/auth/oauth/exchange')
      .send({ code: code1 });
    expect(ex1.status).toBe(200);
    expect(ex1.body.data.accessToken).toBeTruthy();
    expect(ex1.body.data.user.role).toBe(Role.Viewer);

    // Code reuse rejected
    const ex1Reuse = await request(server)
      .post('/api/v1/auth/oauth/exchange')
      .send({ code: code1 });
    expect(ex1Reuse.status).toBe(400);

    // 4. Linking to existing investigator preserves role (no auto-elevation/change)
    const invEmail = `oauth-inv-${ns.runId}@example.com`;
    createdEmails.push(invEmail);
    const hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    const inv = await usersService.createPendingUser({
      email: invEmail,
      passwordHash: await hasher.hash('V3ryStr0ng!OAuthInv'),
      name: 'Existing Inv',
      role: Role.Investigator,
    });
    await usersService.markVerified(inv.id);

    const linkResult = await oauthService.handleProfile(
      {
        provider: 'github',
        providerId: `gh-${ns.runId}`,
        email: invEmail,
        emailVerified: true,
        name: 'Existing Inv',
      },
      { ip: '127.0.0.1', userAgent: 'Firefox/131.0' },
    );
    const code2 = new URL(linkResult.redirectUrl).searchParams.get('code')!;
    const ex2 = await request(server)
      .post('/api/v1/auth/oauth/exchange')
      .send({ code: code2 });
    expect(ex2.status).toBe(200);
    expect(ex2.body.data.user.role).toBe(Role.Investigator);

    const reloaded = await usersService.findByEmail(invEmail);
    expect(reloaded?.providers).toEqual([
      { provider: 'github', providerId: `gh-${ns.runId}` },
    ]);

    // 5. Disabled user blocked
    await usersService.updateStatus(
      'system-admin',
      inv.id,
      UserStatus.Disabled,
    );
    await expect(
      oauthService.handleProfile(
        {
          provider: 'github',
          providerId: `gh-${ns.runId}`,
          email: invEmail,
          emailVerified: true,
          name: 'Existing Inv',
        },
        { ip: '127.0.0.1', userAgent: 'Firefox/131.0' },
      ),
    ).rejects.toThrow(AppException);

    // 6. LoginSucceeded carries provider
    expect(loginEvents.some((e) => e.provider === 'google')).toBe(true);
    expect(loginEvents.some((e) => e.provider === 'github')).toBe(true);
  });
});
