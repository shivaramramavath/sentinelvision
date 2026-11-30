import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createLearningIndexesMigration: Migration = {
  name: '20261130-0200-create-learning-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'cases',
      { allowTraining: 1, deletedAt: 1 },
      { name: 'idx_cases_allow_training_deleted' },
    );
    await createIndexSafe(
      db,
      'training_datasets',
      { version: 1 },
      { unique: true, name: 'uq_training_datasets_version' },
    );
    await createIndexSafe(
      db,
      'training_datasets',
      { expiresAt: 1 },
      { name: 'idx_training_datasets_expires_at' },
    );
  },

  async down(db: Db): Promise<void> {
    await db
      .collection('cases')
      .dropIndex('idx_cases_allow_training_deleted')
      .catch(() => undefined);
    await db
      .collection('training_datasets')
      .dropIndex('uq_training_datasets_version')
      .catch(() => undefined);
    await db
      .collection('training_datasets')
      .dropIndex('idx_training_datasets_expires_at')
      .catch(() => undefined);
  },
};
