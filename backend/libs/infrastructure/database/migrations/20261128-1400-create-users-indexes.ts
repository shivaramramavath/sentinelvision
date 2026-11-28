import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createUsersIndexesMigration: Migration = {
  name: '20261128-1400-create-users-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'users',
      { email: 1 },
      { unique: true, name: 'uq_email' },
    );
    await createIndexSafe(
      db,
      'users',
      { role: 1, status: 1 },
      { name: 'idx_role_status' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'users' }).hasNext();
    if (exists) {
      await db.dropCollection('users');
    }
  },
};
