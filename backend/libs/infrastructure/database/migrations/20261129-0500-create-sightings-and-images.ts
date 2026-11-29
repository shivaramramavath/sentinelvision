import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createSightingsAndImagesMigration: Migration = {
  name: '20261129-0500-create-sightings-and-images',
  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'sightings',
      { caseId: 1, firstSeenUtc: 1 },
      { name: 'idx_sightings_case_first_seen' },
    );
    await createIndexSafe(
      db,
      'sightings',
      { status: 1, caseId: 1 },
      { name: 'idx_sightings_status_case' },
    );
    await createIndexSafe(
      db,
      'sightings',
      { cameraId: 1, lastSeenUtc: -1 },
      { name: 'idx_sightings_camera_last_seen' },
    );
    await createIndexSafe(
      db,
      'sighting_images',
      { sightingId: 1, kind: 1 },
      { name: 'idx_sighting_images_sighting_kind' },
    );
  },
  async down(db: Db): Promise<void> {
    await db
      .collection('sightings')
      .dropIndexes()
      .catch(() => undefined);
    await db
      .collection('sighting_images')
      .dropIndexes()
      .catch(() => undefined);
  },
};
