import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createJourneysIndexesMigration: Migration = {
  name: '20261129-0900-create-journeys-indexes',
  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'journeys',
      { caseId: 1 },
      { unique: true, name: 'uq_journeys_case_id' },
    );
  },
  async down(db: Db): Promise<void> {
    await db
      .collection('journeys')
      .dropIndexes()
      .catch(() => undefined);
  },
};
