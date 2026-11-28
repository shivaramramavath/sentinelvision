import type { Db, Migration } from '../migration.types.js';

export const baselineMigration: Migration = {
  name: '0001-baseline',

  async up(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'migrations' }).hasNext();
    if (!exists) {
      await db.createCollection('migrations');
    }
    await db
      .collection('migrations')
      .createIndex({ name: 1 }, { unique: true, name: 'uq_name' });
  },

  async down(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'migrations' }).hasNext();
    if (exists) {
      await db.dropCollection('migrations');
    }
  },
};
