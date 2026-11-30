import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createModelMetricsDailyMigration: Migration = {
  name: '20261130-0100-create-model-metrics-daily',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'model_metrics_daily',
      { date: 1, modelVersion: 1, cameraId: 1 },
      { unique: true, name: 'uq_model_metrics_daily_date_ver_cam' },
    );
    await createIndexSafe(
      db,
      'retraining_tasks',
      { status: 1, createdAt: -1 },
      { name: 'idx_retraining_tasks_status_created' },
    );
  },

  async down(db: Db): Promise<void> {
    await db
      .collection('model_metrics_daily')
      .dropIndex('uq_model_metrics_daily_date_ver_cam')
      .catch(() => undefined);
    await db
      .collection('retraining_tasks')
      .dropIndex('idx_retraining_tasks_status_created')
      .catch(() => undefined);
  },
};
