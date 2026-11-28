import { createIndexSafe, createTtlIndex } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createOutboxIndexesMigration: Migration = {
  name: '20261128-1200-create-outbox-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'outbox',
      { messageId: 1 },
      { unique: true, name: 'uq_messageId' },
    );
    await createIndexSafe(
      db,
      'outbox',
      { state: 1, nextAttemptAt: 1 },
      { name: 'idx_state_nextAttemptAt' },
    );
    await createTtlIndex(db, 'outbox', 'sentAt', 604800);
  },

  async down(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'outbox' }).hasNext();
    if (exists) {
      await db.dropCollection('outbox');
    }
  },
};
