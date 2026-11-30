import { describe, expect, it } from 'vitest';
import { simulateBackpressure } from '../../../tests/chaos/backpressure.js';
import { simulateReconnectStorm } from '../../../tests/chaos/reconnect-storm.js';
import { runChaosSuite } from '../../../tests/chaos/runner.js';
import { ALL_CHAOS_SCENARIOS } from '../../../tests/chaos/scenarios.js';
import { runSoakTest } from '../../../tests/chaos/soak.js';

describe('Phase 51: Chaos & resilience harnesses', () => {
  it('defines all 6 failure scenarios with expected impact and recovery budgets', async () => {
    const results = await runChaosSuite(ALL_CHAOS_SCENARIOS, { dryRun: true });
    expect(results).toHaveLength(6);
    expect(results.map((r) => r.id)).toEqual([
      'kill-ml-worker',
      'pause-kafka',
      'restart-redis',
      'stop-mediamtx',
      'drop-sockets',
      'delay-mongo',
    ]);
    for (const r of results) {
      expect(r.status).toBe('dry-run');
      expect(r.recoverWithinSec).toBeGreaterThan(0);
    }
  });

  it('bounds queue depth and routes poison messages to DLQ under backpressure', () => {
    const report = simulateBackpressure(500, 100, 50);
    expect(report.maxQueueDepth).toBeLessThanOrEqual(100);
    expect(report.droppedStaleFrames).toBeGreaterThan(0);
    expect(report.dlqMessages).toBeGreaterThan(0);
    expect(report.bounded).toBe(true);
  });

  it('spreads 300 concurrent socket reconnects with jittered backoff', () => {
    const report = simulateReconnectStorm(300);
    expect(report.clients).toBe(300);
    expect(report.jittered).toBe(true);
    expect(report.maxClientsPerSecond).toBeLessThan(300);
  });

  it('collects memory and error samples in soak runner', async () => {
    const samples = await runSoakTest({ durationMs: 5, sampleIntervalMs: 1 });
    expect(samples.length).toBeGreaterThanOrEqual(1);
    expect(samples[0]?.rssMb).toBeGreaterThan(0);
  });
});
