import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createCamerasIndexesMigration: Migration = {
  name: '20261128-2000-create-cameras-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'cameras',
      { location: '2dsphere' } as unknown as Record<string, 1 | -1>,
      { name: 'idx_location_2dsphere' },
    );
    await createIndexSafe(
      db,
      'cameras',
      { status: 1, type: 1 },
      { name: 'idx_status_type' },
    );
    await createIndexSafe(
      db,
      'cameras',
      { name: 1 },
      { unique: true, name: 'uq_name' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'cameras' }).hasNext();
    if (exists) {
      await db.dropCollection('cameras');
    }
  },
};
