import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createThresholdProfilesMigration: Migration = {
  name: '20261129-0300-create-threshold-profiles',
  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'threshold_profiles',
      { scope: 1, scopeRef: 1, active: 1 },
      { name: 'idx_threshold_scope_active' },
    );
    await db.collection('threshold_profiles').updateOne(
      { scope: 'default', scopeRef: null },
      {
        $setOnInsert: {
          scope: 'default',
          scopeRef: null,
          bands: { low: 0.45, medium: 0.65, high: 0.85 },
          reidOnlyBands: { low: 0.6, medium: 0.78, high: 0.92 },
          verify: { auto: 0.9, faceOnlyStrict: 0.95, margin: 0.12 },
          active: true,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
  },
  async down(db: Db): Promise<void> {
    await db.collection('threshold_profiles').deleteOne({ scope: 'default' });
  },
};
