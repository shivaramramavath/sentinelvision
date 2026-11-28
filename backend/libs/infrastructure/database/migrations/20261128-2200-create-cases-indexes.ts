import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createCasesIndexesMigration: Migration = {
  name: '20261128-2200-create-cases-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'cases',
      { caseNumber: 1 },
      { unique: true, name: 'uq_case_number' },
    );
    await createIndexSafe(
      db,
      'cases',
      { status: 1, priority: -1, createdAt: -1 },
      { name: 'idx_status_priority_created' },
    );
    await createIndexSafe(
      db,
      'cases',
      { personName: 'text' } as unknown as Record<string, 1 | -1>,
      { name: 'idx_person_name_text' },
    );
    await createIndexSafe(
      db,
      'cases',
      { deletedAt: 1 },
      { name: 'idx_cases_deleted_at' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'cases' }).hasNext();
    if (exists) {
      await db.dropCollection('cases');
    }
  },
};
