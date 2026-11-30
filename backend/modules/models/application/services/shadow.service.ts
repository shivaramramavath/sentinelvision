import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  ShadowReport,
  type ShadowReportDocument,
} from '../../infrastructure/schemas/shadow-report.schema.js';

export interface ShadowReportDto {
  id: string;
  date: string;
  candidateVersion: string;
  agreementRate: number;
  scoreDeltaMean: number;
  wouldEmit: number;
  activeEmit: number;
  perCamera: Record<string, Record<string, number>>;
}

@Injectable()
export class ShadowService {
  constructor(
    @InjectModel(ShadowReport.name)
    private readonly reportModel: Model<ShadowReportDocument>,
  ) {}

  async recordDailyReport(input: {
    date: string;
    candidateVersion: string;
    agreementRate: number;
    scoreDeltaMean: number;
    wouldEmit: number;
    activeEmit: number;
    perCamera?: Record<string, Record<string, number>>;
  }): Promise<ShadowReportDto> {
    const doc = await this.reportModel
      .findOneAndUpdate(
        { date: input.date, candidateVersion: input.candidateVersion },
        {
          $set: {
            agreementRate: input.agreementRate,
            scoreDeltaMean: input.scoreDeltaMean,
            wouldEmit: input.wouldEmit,
            activeEmit: input.activeEmit,
            perCamera: input.perCamera ?? {},
          },
        },
        { upsert: true, returnDocument: 'after' },
      )
      .lean()
      .exec();

    return {
      id: String(doc?._id ?? ''),
      date: input.date,
      candidateVersion: input.candidateVersion,
      agreementRate: input.agreementRate,
      scoreDeltaMean: input.scoreDeltaMean,
      wouldEmit: input.wouldEmit,
      activeEmit: input.activeEmit,
      perCamera: input.perCamera ?? {},
    };
  }

  async listReports(
    candidateVersion?: string,
    limit = 30,
  ): Promise<ShadowReportDto[]> {
    const filter = candidateVersion ? { candidateVersion } : {};
    const rows = await this.reportModel
      .find(filter)
      .sort({ date: -1 })
      .limit(Math.min(limit, 90))
      .lean()
      .exec();

    return rows.map((r) => ({
      id: String(r._id),
      date: r.date,
      candidateVersion: r.candidateVersion,
      agreementRate: r.agreementRate,
      scoreDeltaMean: r.scoreDeltaMean,
      wouldEmit: r.wouldEmit,
      activeEmit: r.activeEmit,
      perCamera: r.perCamera ?? {},
    }));
  }
}
