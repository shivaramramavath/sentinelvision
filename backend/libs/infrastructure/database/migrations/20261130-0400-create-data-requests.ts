import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createDataRequestsMigration: Migration = {
  name: '20261130-0400-create-data-requests',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'data_requests',
      { status: 1, createdAt: -1 },
      { name: 'idx_data_requests_status_created' },
    );
    await createIndexSafe(
      db,
      'cases',
      { legalHold: 1, deletedAt: 1 },
      { name: 'idx_cases_legal_hold_deleted' },
    );
  },

  async down(db: Db): Promise<void> {
    await db
      .collection('data_requests')
      .dropIndex('idx_data_requests_status_created')
      .catch(() => undefined);
    await db
      .collection('cases')
      .dropIndex('idx_cases_legal_hold_deleted')
      .catch(() => undefined);
  },
};
