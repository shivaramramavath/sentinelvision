import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import { ModelMonitoringService } from '../../modules/models/application/services/model-monitoring.service.js';

describe('Phase 51b: ModelMonitoringService', () => {
  it('returns daily metrics, drift alerts, bias note, and creates pending task without auto-retrain', async () => {
    const mockRows = [
      {
        date: '2026-11-30',
        modelVersion: 'fusion@1',
        cameraId: 'cam-1',
        candidates: 40,
        bandMix: { high: 15, medium: 25 },
        confirmed: 18,
        rejected: 2,
        hardNegativeRate: 0.1,
        psi: 0.34,
        ks: 0.42,
      },
    ];
    const metricModel = {
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValue(mockRows),
      }),
    };
    const insertOne = vi.fn().mockResolvedValue({ insertedId: 'task-1' });
    const connection = {
      db: {
        collection: vi.fn().mockReturnValue({
          find: vi.fn().mockReturnValue({
            sort: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            toArray: vi.fn().mockResolvedValue([]),
          }),
          insertOne,
        }),
      },
    };
    const events = new EventEmitter2();
    const emitted: string[] = [];
    events.on('model.retraining.requested', () => emitted.push('retrain'));
    events.on('verification.override.high', () => emitted.push('override'));

    const service = new ModelMonitoringService(
      metricModel as never,
      connection as never,
      events,
    );

    const summary = await service.getMetrics();
    expect(summary.daily[0]?.reviewerPrecision).toBe(0.9);
    expect(summary.alerts).toHaveLength(1);
    expect(summary.biasNote).toContain('ground truth');

    const task = await service.createPendingRetrainingTask(
      'Sustained PSI > 0.2',
    );
    expect(task.status).toBe('pending_admin_approval');
    expect(task.autoRetrain).toBe(false);
    expect(service.checkOverrideSignal(40, 5)).toBe(true);
    expect(emitted).toEqual(['retrain', 'override']);
  });
});
