import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import {
  ModelMetricDaily,
  type ModelMetricDailyDocument,
} from '../../infrastructure/schemas/model-metric-daily.schema.js';

export interface MonitoringSummaryDto {
  daily: Array<{
    date: string;
    modelVersion: string;
    cameraId?: string;
    candidates: number;
    bandMix: Record<string, number>;
    confirmed: number;
    rejected: number;
    reviewerPrecision: number | null;
    hardNegativeRate: number;
    psi?: number;
    ks?: number;
  }>;
  alerts: Array<{
    cameraId?: string;
    modelVersion: string;
    date: string;
    psi: number;
    ks?: number;
  }>;
  pendingTasks: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
  }>;
  biasNote: string;
}

const REVIEWER_BIAS_NOTE =
  'Reviewer precision is biased (only flagged candidates are reviewed); recall cannot be measured without labelled ground truth.';

@Injectable()
export class ModelMonitoringService {
  constructor(
    @InjectModel(ModelMetricDaily.name)
    private readonly metricModel: Model<ModelMetricDailyDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async getMetrics(params?: {
    modelVersion?: string;
    cameraId?: string;
    limit?: number;
  }): Promise<MonitoringSummaryDto> {
    const filter: Record<string, unknown> = {};
    if (params?.modelVersion) filter.modelVersion = params.modelVersion;
    if (params?.cameraId) filter.cameraId = params.cameraId;

    const rows = await this.metricModel
      .find(filter)
      .sort({ date: -1 })
      .limit(Math.min(params?.limit ?? 30, 90))
      .lean()
      .exec();

    const daily = rows.map((r) => {
      const reviewed = r.confirmed + r.rejected;
      return {
        date: r.date,
        modelVersion: r.modelVersion,
        cameraId: r.cameraId,
        candidates: r.candidates,
        bandMix: r.bandMix ?? {},
        confirmed: r.confirmed,
        rejected: r.rejected,
        reviewerPrecision:
          reviewed > 0 ? Number((r.confirmed / reviewed).toFixed(4)) : null,
        hardNegativeRate: r.hardNegativeRate ?? 0,
        psi: r.psi,
        ks: r.ks,
      };
    });

    const alerts = daily
      .filter((d) => typeof d.psi === 'number' && d.psi > 0.2)
      .map((d) => ({
        cameraId: d.cameraId,
        modelVersion: d.modelVersion,
        date: d.date,
        psi: d.psi as number,
        ks: d.ks,
      }));

    const db = this.connection.db;
    const rawTasks = db
      ? await db
          .collection('retraining_tasks')
          .find({ status: 'pending_admin_approval' })
          .sort({ createdAt: -1 })
          .limit(20)
          .toArray()
      : [];

    const pendingTasks = rawTasks.map((t) => ({
      id: String(t._id),
      reason: String(t.reason ?? 'Drift / label threshold reached'),
      status: String(t.status ?? 'pending_admin_approval'),
      createdAt:
        t.createdAt instanceof Date
          ? t.createdAt.toISOString()
          : new Date().toISOString(),
    }));

    return {
      daily,
      alerts,
      pendingTasks,
      biasNote: REVIEWER_BIAS_NOTE,
    };
  }

  async createPendingRetrainingTask(reason: string): Promise<{
    id: string;
    status: 'pending_admin_approval';
    autoRetrain: false;
  }> {
    const db = this.connection.db;
    const doc = {
      reason,
      status: 'pending_admin_approval' as const,
      autoRetrain: false as const,
      createdAt: new Date(),
    };
    let id = 'pending-local';
    if (db) {
      const res = await db.collection('retraining_tasks').insertOne(doc);
      id = String(res.insertedId);
    }
    this.events.emit('model.retraining.requested', { id, reason });
    return { id, status: 'pending_admin_approval', autoRetrain: false };
  }

  checkOverrideSignal(autoVerifiedTotal: number, overrides: number): boolean {
    if (autoVerifiedTotal < 20) return false;
    const rate = overrides / autoVerifiedTotal;
    if (rate > 0.05) {
      this.events.emit('verification.override.high', {
        overrideRate: Number(rate.toFixed(4)),
        autoVerifiedTotal,
        overrides,
      });
      return true;
    }
    return false;
  }

  async listTrainingRuns(limit = 20): Promise<
    Array<{
      id: string;
      type: string;
      datasetVersion?: string;
      status: string;
      reason?: string;
      mlflowRunId?: string;
      gateReport?: Record<string, unknown>;
      createdAt: string;
    }>
  > {
    const db = this.connection.db;
    if (!db) return [];
    const rows = await db
      .collection('training_runs')
      .find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return rows.map((r) => ({
      id: String(r._id),
      type: String(r.type ?? 'fusion'),
      datasetVersion: r.datasetVersion ? String(r.datasetVersion) : undefined,
      status: String(r.status ?? 'skipped'),
      reason: r.reason ? String(r.reason) : undefined,
      mlflowRunId: r.mlflowRunId ? String(r.mlflowRunId) : undefined,
      gateReport: (r.gateReport as Record<string, unknown>) ?? undefined,
      createdAt:
        r.createdAt instanceof Date
          ? r.createdAt.toISOString()
          : new Date().toISOString(),
    }));
  }
}
