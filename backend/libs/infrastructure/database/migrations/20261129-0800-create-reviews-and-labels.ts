import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createReviewsAndLabelsMigration: Migration = {
  name: '20261129-0800-create-reviews-and-labels',
  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'reviews',
      { candidateId: 1, createdAt: -1 },
      { name: 'idx_reviews_candidate' },
    );
    await createIndexSafe(
      db,
      'reviews',
      { sightingId: 1, createdAt: -1 },
      { name: 'idx_reviews_sighting' },
    );
    await createIndexSafe(
      db,
      'calibration_labels',
      { caseId: 1, createdAt: -1 },
      { name: 'idx_labels_case' },
    );
  },
  async down(db: Db): Promise<void> {
    await db
      .collection('reviews')
      .dropIndexes()
      .catch(() => undefined);
    await db
      .collection('calibration_labels')
      .dropIndexes()
      .catch(() => undefined);
  },
};
