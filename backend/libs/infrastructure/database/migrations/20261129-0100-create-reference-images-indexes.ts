import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createReferenceImagesIndexesMigration: Migration = {
  name: '20261129-0100-create-reference-images-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'reference_images',
      { caseId: 1, createdAt: -1 },
      { name: 'idx_ref_case_created' },
    );
    await createIndexSafe(
      db,
      'reference_images',
      { deletedAt: 1 },
      { name: 'idx_ref_deleted_at' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db
      .listCollections({ name: 'reference_images' })
      .hasNext();
    if (exists) {
      await db.dropCollection('reference_images');
    }
  },
};
