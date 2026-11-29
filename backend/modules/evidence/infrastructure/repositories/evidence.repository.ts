import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { EvidenceMapper } from '../../application/mappers/evidence.mapper.js';
import type { EvidenceEntity } from '../../domain/entities/evidence.entity.js';
import type { IEvidenceRepository } from '../../domain/interfaces/evidence-repository.interface.js';
import { Evidence, type EvidenceDocument } from '../schemas/evidence.schema.js';

@Injectable()
export class EvidenceRepository
  extends BaseRepository<EvidenceEntity, EvidenceDocument>
  implements IEvidenceRepository
{
  constructor(
    @InjectModel(Evidence.name) model: Model<EvidenceDocument>,
    mapper: EvidenceMapper,
  ) {
    super(model, mapper);
  }

  async findByCandidateId(candidateId: string): Promise<EvidenceEntity[]> {
    return this.find({ candidateId }, { sort: { createdAt: 1 } });
  }

  async findByCandidateIds(
    candidateIds: string[],
  ): Promise<Record<string, EvidenceEntity[]>> {
    if (candidateIds.length === 0) return {};
    const rows = await this.find(
      { candidateId: { $in: candidateIds } },
      { sort: { createdAt: 1 } },
    );
    const grouped: Record<string, EvidenceEntity[]> = {};
    for (const row of rows) {
      const list = grouped[row.candidateId] ?? [];
      list.push(row);
      grouped[row.candidateId] = list;
    }
    return grouped;
  }
}
