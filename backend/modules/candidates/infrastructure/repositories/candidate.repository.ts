import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { CandidateMapper } from '../../application/mappers/candidate.mapper.js';
import type { CandidateEntity } from '../../domain/entities/candidate.entity.js';
import type { EvidenceStatus } from '../../domain/enums/candidate.enums.js';
import type {
  CandidateListFilter,
  ICandidateRepository,
} from '../../domain/interfaces/candidate-repository.interface.js';
import {
  Candidate,
  type CandidateDocument,
} from '../schemas/candidate.schema.js';

@Injectable()
export class CandidateRepository
  extends BaseRepository<CandidateEntity, CandidateDocument>
  implements ICandidateRepository
{
  constructor(
    @InjectModel(Candidate.name) model: Model<CandidateDocument>,
    mapper: CandidateMapper,
  ) {
    super(model, mapper);
  }

  async findByEventId(
    eventId: string,
    ctx?: TxSessionContext,
  ): Promise<CandidateEntity | null> {
    return this.findOne({ eventId }, ctx);
  }

  async listFiltered(filter: CandidateListFilter): Promise<CandidateEntity[]> {
    const query: Record<string, unknown> = { deletedAt: null };
    if (filter.caseId) query.caseId = filter.caseId;
    if (filter.band) query.band = filter.band;
    if (filter.status) query.status = filter.status;
    if (filter.cursor) query._id = { $lt: filter.cursor };

    const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
    const docs = await this.model
      .find(query)
      .sort({ ts: -1, _id: -1 })
      .limit(limit)
      .lean<CandidateDocument[]>()
      .exec();
    return docs.map((d) => this.mapper.toDomain(d));
  }

  async updateEvidenceStatus(
    candidateId: string,
    evidenceStatus: EvidenceStatus,
    ctx?: TxSessionContext,
  ): Promise<void> {
    const session = this.getSession(ctx);
    await this.model
      .updateOne(
        { _id: candidateId },
        { $set: { evidenceStatus } },
        session ? { session } : undefined,
      )
      .exec();
  }
}
