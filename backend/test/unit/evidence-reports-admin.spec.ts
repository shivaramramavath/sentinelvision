import { EventEmitter2 } from '@nestjs/event-emitter';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { EvidenceVerifyService } from '../../modules/evidence/application/services/evidence-verify.service.js';
import { ReportProcessor } from '../../modules/reports/infrastructure/messaging/processors/report.processor.js';
import { SettingsService } from '../../modules/settings/application/services/settings.service.js';
import { validateThresholdBands } from '../../modules/thresholds/presentation/controllers/admin-thresholds.controller.js';

describe('Phase 53: Evidence verify, PDF reports, thresholds, and settings', () => {
  it('EvidenceVerifyService detects valid vs corrupted stored asset bytes', async () => {
    const validBytes = Buffer.from('authentic-evidence-crop');
    const validHash = createHash('sha256').update(validBytes).digest('hex');

    const repo = {
      findById: vi.fn().mockResolvedValue({
        id: 'ev-1',
        publicId: 'evidence/ev-1',
        sha256: validHash,
      }),
    };
    const storage = {
      signedUrl: vi.fn().mockReturnValue('https://example.test/signed'),
    };
    const connection = {
      db: {
        collection: vi.fn().mockReturnValue({
          findOne: vi
            .fn()
            .mockResolvedValue({ payload: { sha256: validHash } }),
        }),
      },
    };

    const svc = new EvidenceVerifyService(
      repo as never,
      storage as never,
      connection as never,
      new EventEmitter2(),
    );

    const ok = await svc.verify('ev-1', 'user-1', async () => validBytes);
    expect(ok.match).toBe(true);
    expect(ok.ledgerMatch).toBe(true);

    const bad = await svc.verify('ev-1', 'user-1', async () =>
      Buffer.from('corrupted-bytes'),
    );
    expect(bad.match).toBe(false);
  });

  it('ReportProcessor builds PDF, uploads it, and marks report ready with SHA-256', async () => {
    const update = vi.fn().mockResolvedValue(null);
    const repo = { update };
    const builder = {
      build: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 mock report')),
    };
    const storage = {
      upload: vi.fn().mockResolvedValue({ publicId: 'reports/case-1/r1.pdf' }),
    };

    const proc = new ReportProcessor(
      repo as never,
      builder as never,
      storage as never,
    );
    const res = await proc.processReport({ reportId: 'r-1', caseId: 'case-1' });
    expect(res.publicId).toBe('reports/case-1/r1.pdf');
    expect(res.sha256).toHaveLength(64);
    expect(update).toHaveBeenCalledWith(
      'r-1',
      expect.objectContaining({ status: 'ready', publicId: res.publicId }),
    );
  });

  it('validateThresholdBands enforces ordering and body-only strictness', () => {
    expect(() =>
      validateThresholdBands(
        { low: 0.45, medium: 0.62, high: 0.8 },
        { low: 0.55, medium: 0.72, high: 0.88 },
      ),
    ).not.toThrow();

    expect(() =>
      validateThresholdBands(
        { low: 0.7, medium: 0.6, high: 0.8 },
        { low: 0.75, medium: 0.8, high: 0.9 },
      ),
    ).toThrow();
  });

  it('SettingsService reads defaults and updates typed keys', async () => {
    const store = new Map<string, unknown>();
    const repo = {
      listAll: vi.fn(async () =>
        Array.from(store.entries()).map(([key, value]) => ({ key, value })),
      ),
      upsertKey: vi.fn(async (key: string, value: unknown) => {
        store.set(key, value);
      }),
    };
    const cache = {
      getOrLoad: vi.fn(async (_k: string, loader: () => Promise<unknown>) =>
        loader(),
      ),
      invalidate: vi.fn(async () => undefined),
    };

    const svc = new SettingsService(
      repo as never,
      cache as never,
      new EventEmitter2(),
    );
    const updated = await svc.updateKey(
      'siteTimezone',
      'Asia/Kolkata',
      'admin-1',
    );
    expect(updated.siteTimezone).toBe('Asia/Kolkata');
    expect(updated.defaultAllowTraining).toBe(false);
  });
});
