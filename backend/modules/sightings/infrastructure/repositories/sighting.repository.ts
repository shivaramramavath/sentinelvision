import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { SightingMapper } from '../../application/mappers/sighting.mapper.js';
import type {
  SightingDecision,
  SightingEntity,
} from '../../domain/entities/sighting.entity.js';
import { SightingStatus } from '../../domain/enums/sighting.enums.js';
import type { ISightingRepository } from '../../domain/interfaces/sighting-repository.interface.js';
import { Sighting, type SightingDocument } from '../schemas/sighting.schema.js';

@Injectable()
export class SightingRepository
  extends BaseRepository<SightingEntity, SightingDocument>
  implements ISightingRepository
{
  constructor(
    @InjectModel(Sighting.name) model: Model<SightingDocument>,
    mapper: SightingMapper,
  ) {
    super(model, mapper);
  }

  async findLatestOpenForMerge(
    caseId: string,
    cameraId: string,
    sinceUtc: Date,
    ctx?: TxSessionContext,
  ): Promise<SightingEntity | null> {
    const session = this.getSession(ctx);
    const query = this.model
      .findOne({
        caseId,
        cameraId,
        deletedAt: null,
        status: { $ne: SightingStatus.Rejected },
        lastSeenUtc: { $gte: sinceUtc },
      })
      .sort({ lastSeenUtc: -1 });
    if (session) query.session(session);
    const doc = await query.lean<SightingDocument>().exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async findByCaseId(caseId: string): Promise<SightingEntity[]> {
    return this.find({ caseId }, { sort: { firstSeenUtc: -1 } });
  }

  async mergeCandidate(
    sightingId: string,
    patch: {
      lastSeenUtc: Date;
      candidateId: string;
      frameIncrement: number;
      bestProbability: number;
      band: string;
      bestFaceQuality?: number;
      bestBodyQuality?: number;
    },
    ctx?: TxSessionContext,
  ): Promise<SightingEntity | null> {
    const session = this.getSession(ctx);
    const $set: Record<string, unknown> = {
      lastSeenUtc: patch.lastSeenUtc,
      bestProbability: patch.bestProbability,
      band: patch.band,
    };
    if (patch.bestFaceQuality !== undefined) {
      $set.bestFaceQuality = patch.bestFaceQuality;
    }
    if (patch.bestBodyQuality !== undefined) {
      $set.bestBodyQuality = patch.bestBodyQuality;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: sightingId, deletedAt: null },
        {
          $set,
          $addToSet: { candidateIds: patch.candidateId },
          $inc: { frameCount: patch.frameIncrement, candidateCount: 1 },
        },
        { new: true, ...(session ? { session } : {}) },
      )
      .lean<SightingDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async updateStatus(
    sightingId: string,
    status: SightingStatus,
    ctx?: TxSessionContext,
  ): Promise<void> {
    const session = this.getSession(ctx);
    await this.model
      .updateOne(
        { _id: sightingId },
        { $set: { status } },
        session ? { session } : undefined,
      )
      .exec();
  }

  async recordDecision(
    sightingId: string,
    status: SightingStatus,
    decision: SightingDecision,
    spotCheck?: boolean,
    ctx?: TxSessionContext,
  ): Promise<void> {
    const session = this.getSession(ctx);
    const $set: Record<string, unknown> = { status, decision };
    if (spotCheck !== undefined) {
      $set.spotCheck = spotCheck;
    }
    await this.model
      .updateOne(
        { _id: sightingId },
        { $set },
        session ? { session } : undefined,
      )
      .exec();
  }
}
