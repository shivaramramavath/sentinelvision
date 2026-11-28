import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose, { type Connection } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { createUsersIndexesMigration } from '../../libs/infrastructure/database/migrations/20261128-1400-create-users-indexes.js';
import { UserMapper } from '../../modules/users/application/mappers/user.mapper.js';
import { UsersService } from '../../modules/users/application/services/users.service.js';
import {
  Role,
  UserStatus,
} from '../../modules/users/domain/enums/user.enums.js';
import { UserRepository } from '../../modules/users/infrastructure/repositories/user.repository.js';
import {
  User,
  UserSchema,
  type UserDocument,
} from '../../modules/users/infrastructure/schemas/user.schema.js';
import { createTestNamespace } from '../support/namespace.js';

describe('UsersService & UserRepository (real MongoDB)', () => {
  const ns = createTestNamespace();
  let conn: Connection;
  let usersService: UsersService;

  beforeAll(async () => {
    const env = loadEnv();
    conn = await mongoose
      .createConnection(env.MONGODB_URI, { dbName: ns.mongoDb })
      .asPromise();
    await createUsersIndexesMigration.up(conn.db!);
    const model = conn.model<UserDocument>(User.name, UserSchema);
    const mapper = new UserMapper();
    usersService = new UsersService(
      new UserRepository(model, mapper),
      mapper,
      new EventEmitter2(),
    );
  });

  afterAll(async () => {
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
    await ns.cleanup();
  });

  it('creates pending user, lowercases email lookups, marks verified, and updates passwordHash', async () => {
    const created = await usersService.createPendingUser({
      email: 'Alice.Test@Example.com',
      passwordHash: 'argon2-hash-1',
      name: 'Alice Test',
    });

    expect(created.email).toBe('alice.test@example.com');
    expect(created.role).toBe(Role.Viewer);
    expect(created.status).toBe(UserStatus.Pending);
    expect(created.emailVerified).toBe(false);

    const byUpper = await usersService.findByEmail('ALICE.TEST@EXAMPLE.COM');
    expect(byUpper?.id).toBe(created.id);

    const verified = await usersService.markVerified(created.id);
    expect(verified?.emailVerified).toBe(true);
    expect(verified?.status).toBe(UserStatus.Active);

    const updated = await usersService.updatePasswordHash(
      created.id,
      'argon2-hash-2',
    );
    expect(updated?.passwordHash).toBe('argon2-hash-2');
  }, 15000);
});
