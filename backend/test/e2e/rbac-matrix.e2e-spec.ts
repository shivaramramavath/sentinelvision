import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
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
import type { IPasswordHasher } from '../../modules/auth/domain/interfaces/password-hasher.interface.js';
import { Permission } from '../../modules/rbac/domain/enums/permissions.enum.js';
import { UsersService } from '../../modules/users/application/services/users.service.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { createTestNamespace } from '../support/namespace.js';

describe('RBAC Matrix, Permissions Endpoint & Admin User Rules (E2E)', () => {
  const ns = createTestNamespace();
  let app: INestApplication;
  let conn: Connection;
  let usersService: UsersService;
  const createdEmails: string[] = [];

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
    await app.init();

    usersService = app.get(UsersService);
  });

  afterAll(async () => {
    if (conn) {
      await conn.db!.collection('users').deleteMany({
        email: { $in: createdEmails },
      });
      await conn.dropDatabase();
      await conn.close();
    }
    if (app) await app.close();
    await ns.cleanup();
  });

  async function createAndLogin(role: Role): Promise<{
    id: string;
    email: string;
    token: string;
  }> {
    const email = `rbac-${role}-${ns.runId}@example.com`;
    createdEmails.push(email);
    const password = 'V3ryStr0ng!RbacPass';
    const hasher = app.get<IPasswordHasher>(PASSWORD_HASHER);
    const user = await usersService.createPendingUser({
      email,
      passwordHash: await hasher.hash(password),
      name: `User ${role}`,
      role,
    });
    await usersService.markVerified(user.id);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password });
    expect(loginRes.status).toBe(200);
    return {
      id: user.id,
      email,
      token: loginRes.body.data.accessToken as string,
    };
  }

  it('enforces role matrix across all 5 roles, /auth/permissions, and self/last-admin guards', async () => {
    const server = app.getHttpServer();
    const superAdmin = await createAndLogin(Role.SuperAdmin);
    const investigator = await createAndLogin(Role.Investigator);
    const reviewer = await createAndLogin(Role.Reviewer);
    const viewer = await createAndLogin(Role.Viewer);
    const mobile = await createAndLogin(Role.MobileOperator);

    // 1. Permissions endpoint per role
    const saPerms = await request(server)
      .get('/api/v1/auth/permissions')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(saPerms.status).toBe(200);
    expect(saPerms.body.data.permissions).toContain(Permission.LearningManage);
    expect(saPerms.body.data.permissions).toContain(Permission.UsersManage);

    const invPerms = await request(server)
      .get('/api/v1/auth/permissions')
      .set('Authorization', `Bearer ${investigator.token}`);
    expect(invPerms.body.data.permissions).toContain(Permission.CasesClose);
    expect(invPerms.body.data.permissions).toContain(
      Permission.VerificationManage,
    );
    expect(invPerms.body.data.permissions).not.toContain(
      Permission.LearningManage,
    );

    const revPerms = await request(server)
      .get('/api/v1/auth/permissions')
      .set('Authorization', `Bearer ${reviewer.token}`);
    expect(revPerms.body.data.permissions).toContain(Permission.SightingsRead);
    expect(revPerms.body.data.permissions).not.toContain(Permission.CasesClose);

    const mobPerms = await request(server)
      .get('/api/v1/auth/permissions')
      .set('Authorization', `Bearer ${mobile.token}`);
    expect(mobPerms.body.data.permissions).toEqual([Permission.StreamPublish]);

    // 2. Matrix against /api/v1/users (super_admin only)
    const saList = await request(server)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(saList.status).toBe(200);

    for (const actor of [investigator, reviewer, viewer, mobile]) {
      const denied = await request(server)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${actor.token}`);
      expect(denied.status).toBe(403);
    }

    // 3. Self-demotion & self-disable rejected
    const selfDemote = await request(server)
      .patch(`/api/v1/users/${superAdmin.id}/role`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ role: Role.Viewer });
    expect(selfDemote.status).toBe(400);

    const selfDisable = await request(server)
      .patch(`/api/v1/users/${superAdmin.id}/status`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ status: UserStatus.Disabled });
    expect(selfDisable.status).toBe(400);

    // 4. Promote viewer -> reviewer, then soft delete mobile
    const rolePatch = await request(server)
      .patch(`/api/v1/users/${viewer.id}/role`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ role: Role.Reviewer });
    expect(rolePatch.status).toBe(200);
    expect(rolePatch.body.data.role).toBe(Role.Reviewer);

    const delMobile = await request(server)
      .delete(`/api/v1/users/${mobile.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(delMobile.status).toBe(200);
  });
});
