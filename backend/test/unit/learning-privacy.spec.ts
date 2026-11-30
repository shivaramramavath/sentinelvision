import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import { TrainingDatasetMapper } from '../../modules/learning/application/mappers/training-dataset.mapper.js';
import { DatasetBuilderService } from '../../modules/learning/application/services/dataset-builder.service.js';
import { GoldLabelPolicy } from '../../modules/learning/application/services/gold-label.policy.js';
import { TrainingPermissionService } from '../../modules/learning/application/services/training-permission.service.js';
import { TrainingDatasetEntity } from '../../modules/learning/domain/entities/training-dataset.entity.js';

describe('Phase 51c: Learning gold-label policy, privacy, and retention', () => {
  it('GoldLabelPolicy allows only human_confirmed, human_rejected, and spot_check', () => {
    const policy = new GoldLabelPolicy();
    expect(policy.isGold({ source: 'human_confirmed', caseId: 'c1' })).toBe(
      true,
    );
    expect(policy.isGold({ source: 'human_rejected', caseId: 'c1' })).toBe(
      true,
    );
    expect(policy.isGold({ source: 'spot_check', caseId: 'c1' })).toBe(true);
    expect(policy.isGold({ source: 'auto_verified', caseId: 'c1' })).toBe(
      false,
    );
    expect(policy.isGold({ source: 'ml_verified', caseId: 'c1' })).toBe(false);
  });

  it('DatasetBuilderService reads only stored evidence of allowed cases, enforces case-disjoint splits, and never accesses Redis', async () => {
    const allowedCases = [
      { _id: 'case-1' },
      { _id: 'case-2' },
      { _id: 'case-3' },
    ];
    const allLabels = [
      { caseId: 'case-1', source: 'human_confirmed', label: 1 },
      { caseId: 'case-1', source: 'auto_verified', label: 1 }, // excluded!
      { caseId: 'case-2', source: 'human_rejected', label: 0 },
      { caseId: 'case-3', source: 'spot_check', label: 1 },
    ];
    const evidence = [
      { _id: 'ev-1', caseId: 'case-1', sha256: 'hash1' },
      { _id: 'ev-2', caseId: 'case-2', sha256: 'hash2' },
    ];

    const accessedCollections: string[] = [];
    const connection = {
      db: {
        collection: vi.fn((name: string) => {
          accessedCollections.push(name);
          if (name === 'cases') {
            return {
              find: vi.fn().mockReturnValue({
                project: vi.fn().mockReturnThis(),
                toArray: vi.fn().mockResolvedValue(allowedCases),
              }),
            };
          }
          if (name === 'calibration_labels') {
            return {
              find: vi.fn().mockReturnValue({
                toArray: vi.fn().mockResolvedValue(allLabels),
              }),
            };
          }
          if (name === 'evidence') {
            return {
              find: vi.fn().mockReturnValue({
                project: vi.fn().mockReturnThis(),
                toArray: vi.fn().mockResolvedValue(evidence),
              }),
            };
          }
          return { find: vi.fn() };
        }),
      },
    };

    const datasetRepo = {
      create: vi.fn(async (data) => {
        return new TrainingDatasetEntity({
          id: 'ds-1',
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        });
      }),
    };

    const builder = new DatasetBuilderService(
      connection as never,
      new GoldLabelPolicy(),
      datasetRepo as never,
      new TrainingDatasetMapper(),
      new EventEmitter2(),
    );

    const dto = await builder.build({
      minPairs: 3,
      actorId: 'admin-1',
      retentionDays: 30,
    });

    expect(accessedCollections).toEqual([
      'cases',
      'calibration_labels',
      'evidence',
    ]);
    expect(dto.counts.total).toBe(3); // auto_verified excluded
    expect(dto.counts.positives).toBe(2);
    expect(dto.counts.negatives).toBe(1);
    expect(dto.manifestSha256).toHaveLength(64);
    expect(dto.expiresAt).toBeTruthy();

    // Case-disjoint splits: no case appears in more than one split
    const trainSet = new Set(dto.splits.train ?? []);
    const valSet = new Set(dto.splits.val ?? []);
    const testSet = new Set(dto.splits.test ?? []);
    for (const c of trainSet) {
      expect(valSet.has(c)).toBe(false);
      expect(testSet.has(c)).toBe(false);
    }
  });

  it('TrainingPermissionService withdraws consent and purges datasets for withdrawn cases', async () => {
    const updateOne = vi.fn().mockResolvedValue({ matchedCount: 1 });
    const updateMany = vi.fn().mockResolvedValue({ modifiedCount: 2 });
    const connection = {
      db: {
        collection: vi.fn((name: string) => {
          if (name === 'cases') {
            return {
              updateOne,
              find: vi.fn().mockReturnValue({
                project: vi.fn().mockReturnThis(),
                toArray: vi.fn().mockResolvedValue([{ _id: 'case-1' }]),
              }),
            };
          }
          return { updateMany };
        }),
      },
    };

    const svc = new TrainingPermissionService(
      connection as never,
      new EventEmitter2(),
    );
    const res = await svc.setAllowTraining({
      caseId: 'case-1',
      allowTraining: false,
      actorId: 'admin-1',
    });
    expect(res.allowTraining).toBe(false);
    expect(updateMany).toHaveBeenCalledTimes(1);

    const purged = await svc.purgeExpiredAndWithdrawn();
    expect(purged).toBe(2);
  });
});
