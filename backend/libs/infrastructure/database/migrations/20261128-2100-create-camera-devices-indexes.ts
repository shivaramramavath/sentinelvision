import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createCameraDevicesIndexesMigration: Migration = {
  name: '20261128-2100-create-camera-devices-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'camera_devices',
      { ownerId: 1, approvalStatus: 1 },
      { name: 'idx_owner_status' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db
      .listCollections({ name: 'camera_devices' })
      .hasNext();
    if (exists) {
      await db.dropCollection('camera_devices');
    }
  },
};
