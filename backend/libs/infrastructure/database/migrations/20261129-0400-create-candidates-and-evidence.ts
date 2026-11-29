import { createIndexSafe } from '../migration.helpers.js';
import type { Db, Migration } from '../migration.types.js';

export const createCandidatesAndEvidenceMigration: Migration = {
  name: '20261129-0400-create-candidates-and-evidence',
  async up(db: Db): Promise<void> {
    await createIndexSafe(
      db,
      'candidates',
      { eventId: 1 },
      { unique: true, name: 'uq_candidates_event_id' },
    );
    await createIndexSafe(
      db,
      'candidates',
      { caseId: 1, ts: -1 },
      { name: 'idx_candidates_case_ts' },
    );
    await createIndexSafe(
      db,
      'candidates',
      { status: 1, band: -1, ts: -1 },
      { name: 'idx_candidates_status_band_ts' },
    );
    await createIndexSafe(
      db,
      'evidence',
      { candidateId: 1, kind: 1 },
      { name: 'idx_evidence_candidate_kind' },
    );
    await createIndexSafe(
      db,
      'evidence',
      { caseId: 1 },
      { name: 'idx_evidence_case' },
    );
  },
  async down(db: Db): Promise<void> {
    await db
      .collection('candidates')
      .dropIndexes()
      .catch(() => undefined);
    await db
      .collection('evidence')
      .dropIndexes()
      .catch(() => undefined);
  },
};
