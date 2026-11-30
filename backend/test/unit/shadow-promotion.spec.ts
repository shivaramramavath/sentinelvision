import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import { PromotionService } from '../../modules/models/application/services/promotion.service.js';
import { ReindexProcessor } from '../../modules/models/infrastructure/messaging/processors/reindex.processor.js';

describe('Phase 51e: Shadow gates, auto-activation, and Re-ID reindex', () => {
  it('blocks promotion before minimum shadow days and enforces manual approval for Re-ID', async () => {
    const shadowService = {
      listReports: vi
        .fn()
        .mockResolvedValueOnce([{ agreementRate: 0.96 }])
        .mockResolvedValue([
          { agreementRate: 0.95 },
          { agreementRate: 0.96 },
          { agreementRate: 0.97 },
        ]),
    };
    const activateModel = {
      execute: vi
        .fn()
        .mockResolvedValue({ name: 'calibration', version: 'v2' }),
    };
    const svc = new PromotionService(
      shadowService as never,
      activateModel as never,
      new EventEmitter2(),
    );

    const tooEarly = await svc.canPromote({
      name: 'reid',
      version: 'v2',
      approverId: 'admin-1',
    });
    expect(tooEarly.allowed).toBe(false);

    const reidAuto = await svc.tryAutoActivateCalibration({
      name: 'reid',
      version: 'v2',
      autoActivateCalibration: true,
      gatesPassed: true,
    });
    expect(reidAuto.activated).toBe(false);

    const calAuto = await svc.tryAutoActivateCalibration({
      name: 'calibration',
      version: 'v2',
      autoActivateCalibration: true,
      gatesPassed: true,
    });
    expect(calAuto.activated).toBe(true);
    expect(activateModel.execute).toHaveBeenCalledWith({
      name: 'calibration',
      version: 'v2',
      actorId: 'system:auto',
    });
  });

  it('ReindexProcessor swaps ACTIVE_VECTOR_INDEX and keeps PREVIOUS_VECTOR_INDEX for rollback', async () => {
    const store = new Map<string, string>([
      ['ACTIVE_VECTOR_INDEX', 'sentinel-reid-v1'],
    ]);
    const redis = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
        return 'OK';
      }),
      publish: vi.fn(async () => 1),
    };
    const connection = {
      db: {
        collection: vi.fn().mockReturnValue({
          countDocuments: vi.fn().mockResolvedValue(5),
        }),
      },
    };

    const proc = new ReindexProcessor(connection as never, redis as never);
    const res = await proc.executeReindex({
      name: 'reid',
      version: '2',
      actorId: 'admin-1',
    });

    expect(res.swapped).toBe(true);
    expect(res.parityChecked).toBe(true);
    expect(res.previousIndex).toBe('sentinel-reid-v1');
    expect(store.get('ACTIVE_VECTOR_INDEX')).toBe('sentinel-reid-v2');
    expect(store.get('PREVIOUS_VECTOR_INDEX')).toBe('sentinel-reid-v1');
  });
});
