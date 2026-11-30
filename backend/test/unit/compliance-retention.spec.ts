import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import { AccessReviewService } from '../../modules/compliance/application/services/access-review.service.js';
import { ConfigRetentionPolicy } from '../../modules/compliance/application/services/config-retention.policy.js';
import { RetentionPurgeService } from '../../modules/compliance/application/services/retention-purge.service.js';
import { UpdateDataRequestUseCase } from '../../modules/compliance/application/use-cases/update-data-request.use-case.js';
import { DataRequestEntity } from '../../modules/compliance/domain/entities/data-request.entity.js';

describe('Phase 54: Retention purge, legal hold, and data-subject erasure', () => {
  it('RetentionPurgeService deletes expired non-held data and skips legal-hold cases', async () => {
    const updateMany = vi.fn().mockResolvedValue({ modifiedCount: 2 });
    const connection = {
      db: {
        collection: vi.fn((name: string) => {
          if (name === 'cases') {
            return {
              find: vi.fn().mockReturnValue({
                project: vi.fn().mockReturnThis(),
                toArray: vi.fn().mockResolvedValue([{ _id: 'held-case' }]),
              }),
            };
          }
          return {
            countDocuments: vi.fn().mockResolvedValue(1),
            find: vi.fn().mockReturnValue({
              project: vi.fn().mockReturnThis(),
              toArray: vi
                .fn()
                .mockResolvedValue([{ _id: 'doc-1' }, { _id: 'doc-2' }]),
            }),
            updateMany,
          };
        }),
      },
    };
    const events = new EventEmitter2();
    const emitted: unknown[] = [];
    events.on('compliance.retention.purged', (e) => emitted.push(e));

    const svc = new RetentionPurgeService(
      connection as never,
      new ConfigRetentionPolicy(),
      events,
    );
    const results = await svc.purgeAll();
    expect(results.length).toBe(6);
    expect(results[0]?.deleted).toBe(2);
    expect(results[0]?.skippedHeld).toBe(1);
    expect(results[0]?.idsHash).toHaveLength(64);
    expect(emitted.length).toBe(6);
  });

  it('UpdateDataRequestUseCase blocks erasure under legalHold and completes otherwise', async () => {
    const req = new DataRequestEntity({
      id: 'dr-1',
      type: 'erasure',
      subjectRef: 'SV-2026-000001',
      status: 'open',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    const repo = {
      findById: vi.fn().mockResolvedValue(req),
      update: vi.fn().mockResolvedValue(req),
    };
    const mapper = { toDto: vi.fn((e: DataRequestEntity) => ({ id: e.id })) };
    const updateMany = vi.fn().mockResolvedValue({ modifiedCount: 1 });
    const findOne = vi
      .fn()
      .mockResolvedValueOnce({ _id: 'c1', legalHold: true })
      .mockResolvedValueOnce({ _id: 'c1', legalHold: false });
    const connection = {
      db: {
        collection: vi.fn((name: string) => {
          if (name === 'cases') {
            return { findOne };
          }
          return { updateMany };
        }),
      },
    };

    const uc = new UpdateDataRequestUseCase(
      repo as never,
      mapper as never,
      connection as never,
      new EventEmitter2(),
    );

    await expect(
      uc.execute({ id: 'dr-1', status: 'done', actorId: 'admin-1' }),
    ).rejects.toThrow('legal hold');

    await uc.execute({ id: 'dr-1', status: 'done', actorId: 'admin-1' });
    expect(updateMany).toHaveBeenCalledTimes(4);
  });

  it('AccessReviewService expires old consents and summarizes audit actors', async () => {
    const connection = {
      db: {
        collection: vi.fn((name: string) => {
          if (name === 'consent_records') {
            return {
              updateMany: vi.fn().mockResolvedValue({ modifiedCount: 3 }),
            };
          }
          return {
            aggregate: vi.fn().mockReturnValue({
              toArray: vi
                .fn()
                .mockResolvedValue([{ _id: 'admin-1', actions: 12 }]),
            }),
          };
        }),
      },
    };
    const svc = new AccessReviewService(
      connection as never,
      new EventEmitter2(),
    );
    expect(await svc.enforceConsentExpiry()).toBe(3);
    const report = await svc.generateMonthlyAccessReview(30);
    expect(report.byActor[0]).toEqual({ actorId: 'admin-1', actions: 12 });
  });
});
