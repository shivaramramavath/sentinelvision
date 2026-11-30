import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createShadowReportsMigration: Migration = {
  name: '20261130-0300-create-shadow-reports',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'shadow_reports',
      { date: 1, candidateVersion: 1 },
      { unique: true, name: 'uq_shadow_reports_date_version' },
    );
  },

  async down(db: Db): Promise<void> {
    await db
      .collection('shadow_reports')
      .dropIndex('uq_shadow_reports_date_version')
      .catch(() => undefined);
  },
};
