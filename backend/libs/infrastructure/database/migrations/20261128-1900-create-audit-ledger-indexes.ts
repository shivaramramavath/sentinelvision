import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createAuditLedgerIndexesMigration: Migration = {
  name: '20261128-1900-create-audit-ledger-indexes',

  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'audit_ledger',
      { seq: 1 },
      { unique: true, name: 'uq_seq' },
    );
    await createIndexSafe(
      db,
      'audit_ledger',
      { type: 1, ts: -1 },
      { name: 'idx_type_ts' },
    );
    await createIndexSafe(
      db,
      'audit_ledger',
      { actorId: 1, ts: -1 },
      { name: 'idx_actor_ts' },
    );
    await createIndexSafe(
      db,
      'audit_ledger',
      { subjectType: 1, subjectId: 1, ts: -1 },
      { name: 'idx_subject_ts' },
    );
  },

  async down(db: Db): Promise<void> {
    const exists = await db.listCollections({ name: 'audit_ledger' }).hasNext();
    if (exists) {
      await db.dropCollection('audit_ledger');
    }
  },
};
