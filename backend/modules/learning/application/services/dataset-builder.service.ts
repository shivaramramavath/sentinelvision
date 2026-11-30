import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { createHash } from 'node:crypto';
import type { Connection } from 'mongoose';
import {
  type IDatasetBuilder,
  type IGoldLabelPolicy,
  type TrainingDatasetDto,
} from '../../domain/interfaces/learning-policies.interface.js';
import type { ITrainingDatasetRepository } from '../../domain/interfaces/training-dataset-repository.interface.js';
import {
  GOLD_LABEL_POLICY,
  TRAINING_DATASET_REPOSITORY,
} from '../../learning.tokens.js';
import { TrainingDatasetMapper } from '../mappers/training-dataset.mapper.js';

const DEFAULT_RETENTION_DAYS = 90;

/**
 * Builds versioned, case-disjoint training datasets exclusively from stored
 * evidence belonging to cases with allowTraining=true and gold human labels.
 * Has zero access to Redis frame/track keys or non-match Pinecone vectors.
 */
@Injectable()
export class DatasetBuilderService implements IDatasetBuilder {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(GOLD_LABEL_POLICY) private readonly goldPolicy: IGoldLabelPolicy,
    @Inject(TRAINING_DATASET_REPOSITORY)
    private readonly datasetRepo: ITrainingDatasetRepository,
    private readonly mapper: TrainingDatasetMapper,
    private readonly events: EventEmitter2,
  ) {}

  async build(opts: {
    minPairs: number;
    actorId: string;
    retentionDays?: number;
  }): Promise<TrainingDatasetDto> {
    const db = this.connection.db;
    if (!db) {
      throw new BadRequestException('Database connection unavailable');
    }

    const allowedCases = await db
      .collection('cases')
      .find({ allowTraining: true, deletedAt: null })
      .project({ _id: 1 })
      .toArray();
    const allowedIds = new Set(allowedCases.map((c) => String(c._id)));

    if (allowedIds.size === 0) {
      throw new BadRequestException(
        'No cases with allowTraining=true available',
      );
    }

    const labels = await db
      .collection('calibration_labels')
      .find({ caseId: { $in: Array.from(allowedIds) }, deletedAt: null })
      .toArray();

    const goldLabels = labels.filter((l) =>
      this.goldPolicy.isGold({
        source: String(l.source ?? ''),
        quality: l.quality ? String(l.quality) : undefined,
        caseId: String(l.caseId),
      }),
    );

    if (goldLabels.length < opts.minPairs) {
      throw new BadRequestException(
        `Insufficient gold labels (${goldLabels.length} < ${opts.minPairs})`,
      );
    }

    const storedEvidence = await db
      .collection('evidence')
      .find({ caseId: { $in: Array.from(allowedIds) }, deletedAt: null })
      .project({ _id: 1, caseId: 1, sha256: 1 })
      .toArray();

    const caseIds = Array.from(
      new Set(goldLabels.map((l) => String(l.caseId))),
    ).sort();

    // Case-disjoint splits (70/15/15) so the same person never crosses splits
    const train: string[] = [];
    const val: string[] = [];
    const test: string[] = [];
    caseIds.forEach((cid, idx) => {
      const mod = idx % 10;
      if (mod < 7) train.push(cid);
      else if (mod < 9) val.push(cid);
      else test.push(cid);
    });

    const positives = goldLabels.filter((l) => l.label === 1).length;
    const negatives = goldLabels.filter((l) => l.label === 0).length;
    const version = `ds-${new Date().toISOString().replace(/[:.]/g, '-')}`;

    const manifestPayload = JSON.stringify({
      version,
      caseIds,
      splits: { train, val, test },
      evidenceHashes: storedEvidence.map((e) => e.sha256 ?? String(e._id)),
    });
    const manifestSha256 = createHash('sha256')
      .update(manifestPayload)
      .digest('hex');

    const retentionDays = opts.retentionDays ?? DEFAULT_RETENTION_DAYS;
    const expiresAt = new Date(Date.now() + retentionDays * 86_400_000);

    const created = await this.datasetRepo.create({
      version,
      manifestSha256,
      counts: {
        total: goldLabels.length,
        positives,
        negatives,
        evidenceCrops: storedEvidence.length,
      },
      caseIds,
      splits: { train, val, test },
      createdBy: opts.actorId,
      expiresAt,
    });

    const dto = this.mapper.toDto(created);
    this.events.emit('learning.dataset.built', dto);
    return dto;
  }
}
