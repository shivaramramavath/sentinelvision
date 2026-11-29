import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createNotificationsIndexesMigration: Migration = {
  name: '20261129-0700-create-notifications-indexes',
  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'notifications',
      { userId: 1, readAt: 1, createdAt: -1 },
      { name: 'idx_notifications_user_read_created' },
    );
    await createIndexSafe(
      db,
      'notifications',
      { createdAt: 1 },
      {
        expireAfterSeconds: 180 * 24 * 3600,
        name: 'ttl_notifications_180d',
      },
    );
  },
  async down(db: Db): Promise<void> {
    await db
      .collection('notifications')
      .dropIndexes()
      .catch(() => undefined);
  },
};
