import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createConsentRecordsIndexesMigration: Migration = {
  name: '20261129-0200-create-consent-records-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'consent_records',
      { cameraId: 1, validTo: -1 },
      { name: 'idx_consent_camera_valid_to' },
    );
    await createIndexSafe(
      db,
      'consent_records',
      { deletedAt: 1 },
      { name: 'idx_consent_deleted_at' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db
      .listCollections({ name: 'consent_records' })
      .hasNext();
    if (exists) {
      await db.dropCollection('consent_records');
    }
  },
};
