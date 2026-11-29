import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createPerfIndexesMigration: Migration = {
  name: '20261129-1000-perf-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'candidates',
      { status: 1, band: -1, ts: -1, _id: -1 },
      { name: 'idx_candidates_status_band_ts_id' },
    );
    await createIndexSafe(
      db,
      'candidates',
      { deletedAt: 1, ts: -1, _id: -1 },
      { name: 'idx_candidates_deleted_ts_id' },
    );
    await createIndexSafe(
      db,
      'candidates',
      { caseId: 1, deletedAt: 1, ts: -1, _id: -1 },
      { name: 'idx_candidates_case_deleted_ts_id' },
    );
    await createIndexSafe(
      db,
      'candidates',
      { evidenceStatus: 1, deletedAt: 1 },
      { name: 'idx_candidates_evidence_status_deleted' },
    );
    await createIndexSafe(
      db,
      'notifications',
      { userId: 1, createdAt: -1, _id: -1 },
      { name: 'idx_notifications_user_created_id' },
    );
    await createIndexSafe(
      db,
      'notifications',
      { deletedAt: 1, createdAt: -1 },
      { name: 'idx_notifications_deleted_created' },
    );
    await createIndexSafe(
      db,
      'audit_ledger',
      { ts: -1, seq: -1 },
      { name: 'idx_audit_ts_seq' },
    );
    await createIndexSafe(
      db,
      'cases',
      { status: 1, deletedAt: 1, priority: 1, updatedAt: -1, _id: -1 },
      { name: 'idx_cases_status_deleted_priority_updated_id' },
    );
    await createIndexSafe(
      db,
      'sightings',
      { status: 1, deletedAt: 1, lastSeenAt: -1, _id: -1 },
      { name: 'idx_sightings_status_deleted_lastseen_id' },
    );
    await createIndexSafe(
      db,
      'sightings',
      { caseId: 1, deletedAt: 1, lastSeenAt: -1, _id: -1 },
      { name: 'idx_sightings_case_deleted_lastseen_id' },
    );
    await createIndexSafe(
      db,
      'cameras',
      { deletedAt: 1, status: 1, _id: -1 },
      { name: 'idx_cameras_deleted_status_id' },
    );
    await createIndexSafe(
      db,
      'camera_devices',
      { status: 1, deletedAt: 1 },
      { name: 'idx_camera_devices_status_deleted' },
    );
  },

  async down(db: Db): Promise<void> {
    const drops: Array<[string, string]> = [
      ['candidates', 'idx_candidates_status_band_ts_id'],
      ['candidates', 'idx_candidates_deleted_ts_id'],
      ['candidates', 'idx_candidates_case_deleted_ts_id'],
      ['candidates', 'idx_candidates_evidence_status_deleted'],
      ['notifications', 'idx_notifications_user_created_id'],
      ['notifications', 'idx_notifications_deleted_created'],
      ['audit_ledger', 'idx_audit_ts_seq'],
      ['cases', 'idx_cases_status_deleted_priority_updated_id'],
      ['sightings', 'idx_sightings_status_deleted_lastseen_id'],
      ['sightings', 'idx_sightings_case_deleted_lastseen_id'],
      ['cameras', 'idx_cameras_deleted_status_id'],
      ['camera_devices', 'idx_camera_devices_status_deleted'],
    ];
    for (const [coll, name] of drops) {
      await db
        .collection(coll)
        .dropIndex(name)
        .catch(() => undefined);
    }
  },
};
