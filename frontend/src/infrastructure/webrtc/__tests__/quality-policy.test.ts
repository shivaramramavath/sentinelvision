import { describe, expect, it } from 'vitest';
import { DEFAULT_QUALITY_LADDER, LadderQualityPolicy } from '../quality-policy';

describe('LadderQualityPolicy', () => {
  it('steps down after 3 consecutive poor samples and recovers after 20s of clean stats', () => {
    const policy = new LadderQualityPolicy(DEFAULT_QUALITY_LADDER);
    let idx = 0;

    // 2 poor samples do not step down yet
    idx = policy.next(idx, { rttMs: 100, lossPct: 8, at: 1_000 });
    expect(idx).toBe(0);
    idx = policy.next(idx, { rttMs: 600, lossPct: 1, at: 3_000 });
    expect(idx).toBe(0);

    // 3rd poor sample steps down from 0 -> 1
    idx = policy.next(idx, { rttMs: 120, lossPct: 7, at: 5_000 });
    expect(idx).toBe(1);

    // Clean stats < 20s stay at 1
    idx = policy.next(idx, { rttMs: 40, lossPct: 0.2, at: 10_000 });
    expect(idx).toBe(1);
    idx = policy.next(idx, { rttMs: 40, lossPct: 0.2, at: 25_000 });
    expect(idx).toBe(1);

    // At >= 20s of clean stats (10_000 -> 30_000), steps back up 1 -> 0
    idx = policy.next(idx, { rttMs: 40, lossPct: 0.2, at: 30_000 });
    expect(idx).toBe(0);
  });
});
