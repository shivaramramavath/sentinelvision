import { describe, expect, it, vi } from 'vitest';
import { checkBackupAge } from '../../scripts/ops/backup-check.js';
import {
  runRebuildPipeline,
  type RebuildContext,
} from '../../scripts/rebuild-vectors.js';

describe('Phase 55: Backup age check and resumable vector rebuild', () => {
  it('checkBackupAge flags missing or stale backups beyond RPO', () => {
    const now = new Date('2026-11-30T12:00:00.000Z');
    const fresh = checkBackupAge({
      lastBackupAt: new Date('2026-11-30T11:30:00.000Z'),
      rpoMinutes: 60,
      now,
    });
    expect(fresh.withinRpo).toBe(true);
    expect(fresh.ageMinutes).toBe(30);

    const stale = checkBackupAge({
      lastBackupAt: new Date('2026-11-30T10:00:00.000Z'),
      rpoMinutes: 60,
      now,
    });
    expect(stale.withinRpo).toBe(false);
    expect(stale.ok).toBe(false);
  });

  it('runRebuildPipeline resumes from checkpoint idempotently and verifies parity', async () => {
    const enrollFn = vi.fn(async () => undefined);
    const ctx: RebuildContext = {
      targetIndex: 'sentinel-reid-v2',
      checkpointId: 'ref-1',
      references: [
        { id: 'ref-1', caseId: 'c1', publicId: 'p1' },
        { id: 'ref-2', caseId: 'c2', publicId: 'p2' },
        { id: 'ref-3', caseId: 'c3', publicId: 'p3' },
      ],
      rebuiltIds: ['ref-1'],
      enrollFn,
      parityCheckFn: vi.fn(async () => true),
    };

    const results = await runRebuildPipeline(ctx);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(enrollFn).toHaveBeenCalledTimes(2);
    expect(ctx.rebuiltIds).toEqual(['ref-1', 'ref-2', 'ref-3']);
    expect(ctx.checkpointId).toBe('ref-3');
  });
});
